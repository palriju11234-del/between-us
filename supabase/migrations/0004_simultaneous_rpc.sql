-- Between Us — Milestone 4: Atomic Simultaneous Submission & Reveal RPC
-- Locks the target round row with SELECT ... FOR UPDATE to prevent race conditions
-- when both players submit at the exact same moment.

create or replace function public.submit_simultaneous_answer(
  p_room_id uuid,
  p_round_id uuid,
  p_player_id uuid,
  p_choice_index integer default null,
  p_skip boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_round public.rounds%rowtype;
  v_is_member boolean;
  v_sub_count integer;
  v_other_player_id uuid;
  v_my_choice integer;
  v_other_choice integer;
  v_subject_choice integer;
  v_guesser_id uuid;
  v_guesser_choice integer;
begin
  -- Lock the round row for the duration of this transaction
  select *
  into v_round
  from public.rounds
  where id = p_round_id
    and room_id = p_room_id
  for update;

  if not found then
    raise exception 'Round not found for room';
  end if;

  if v_round.mode not in ('know_me', 'this_or_that') then
    raise exception 'Round is not a simultaneous mode';
  end if;

  -- Verify active room membership
  select exists (
    select 1
    from public.players
    where id = p_player_id
      and room_id = p_room_id
  ) into v_is_member;

  if not v_is_member then
    raise exception 'Player is not an active member of this room';
  end if;

  -- Idempotent exit if round is already resolved
  if v_round.status in ('revealed', 'skipped', 'completed') then
    return jsonb_build_object(
      'status', v_round.status,
      'revealed', (v_round.status = 'revealed')
    );
  end if;

  if v_round.status <> 'active' then
    raise exception 'Round is not waiting for submissions';
  end if;

  -- Handle zero-penalty skip
  if p_skip then
    insert into public.submissions (round_id, player_id, answer_payload, status)
    values (p_round_id, p_player_id, jsonb_build_object('skipped', true), 'skipped')
    on conflict (round_id, player_id)
    do update set status = 'skipped', answer_payload = jsonb_build_object('skipped', true);

    update public.rounds
    set status = 'skipped',
        revealed_at = now()
    where id = p_round_id;

    return jsonb_build_object(
      'status', 'skipped',
      'revealed', false
    );
  end if;

  if p_choice_index is null or p_choice_index < 0 then
    raise exception 'Invalid choice index';
  end if;

  -- Record submission idempotently (one submission per player per round)
  insert into public.submissions (round_id, player_id, answer_payload, status)
  values (
    p_round_id,
    p_player_id,
    jsonb_build_object('choice_index', p_choice_index),
    'submitted'
  )
  on conflict (round_id, player_id) do nothing;

  -- Check if both players have now submitted
  select count(*)
  into v_sub_count
  from public.submissions
  where round_id = p_round_id
    and status = 'submitted';

  if v_sub_count < 2 then
    return jsonb_build_object(
      'status', 'active',
      'revealed', false
    );
  end if;

  -- Both submitted: atomically flip round to revealed
  update public.rounds
  set status = 'revealed',
      revealed_at = now()
  where id = p_round_id;

  select (answer_payload->>'choice_index')::integer
  into v_my_choice
  from public.submissions
  where round_id = p_round_id
    and player_id = p_player_id
    and status = 'submitted';

  select player_id, (answer_payload->>'choice_index')::integer
  into v_other_player_id, v_other_choice
  from public.submissions
  where round_id = p_round_id
    and player_id <> p_player_id
    and status = 'submitted'
  limit 1;

  if v_round.mode = 'know_me' then
    -- Subject is active_player_id; +10 to guesser only on exact match
    if v_round.active_player_id = p_player_id then
      v_subject_choice := v_my_choice;
      v_guesser_id := v_other_player_id;
      v_guesser_choice := v_other_choice;
    else
      v_subject_choice := v_other_choice;
      v_guesser_id := p_player_id;
      v_guesser_choice := v_my_choice;
    end if;

    if v_guesser_id is not null
       and v_subject_choice is not null
       and v_guesser_choice is not null
       and v_subject_choice = v_guesser_choice then
      insert into public.score_events (room_id, round_id, player_id, points, reason)
      values (p_room_id, p_round_id, v_guesser_id, 10, 'know_me_correct')
      on conflict (room_id, round_id, player_id, reason) do nothing;
    end if;
  elsif v_round.mode = 'this_or_that' then
    -- +10 to both players when choices match
    if v_my_choice is not null
       and v_other_choice is not null
       and v_my_choice = v_other_choice then
      insert into public.score_events (room_id, round_id, player_id, points, reason)
      values
        (p_room_id, p_round_id, p_player_id, 10, 'this_or_that_match'),
        (p_room_id, p_round_id, v_other_player_id, 10, 'this_or_that_match')
      on conflict (room_id, round_id, player_id, reason) do nothing;
    end if;
  end if;

  return jsonb_build_object(
    'status', 'revealed',
    'revealed', true
  );
end;
$$;

revoke all on function public.submit_simultaneous_answer(uuid, uuid, uuid, integer, boolean) from public;
grant execute on function public.submit_simultaneous_answer(uuid, uuid, uuid, integer, boolean) to service_role;
