-- Between Us — Milestone 3 Schema Updates
-- Adds distance_friendly, integer intensity, and unique prompt_text on public.questions

alter table public.questions
  add column if not exists distance_friendly boolean not null default true;

alter table public.questions
  alter column intensity drop default;

alter table public.questions
  alter column intensity type integer
  using (
    case
      when intensity::text ~ '^[0-9]+$' then intensity::integer
      else 1
    end
  );

alter table public.questions
  alter column intensity set default 1;

alter table public.questions
  drop constraint if exists uq_questions_prompt_text;

alter table public.questions
  add constraint uq_questions_prompt_text unique (prompt_text);

-- Ensure service_role has privileges on all tables
grant usage on schema public to service_role;
grant all privileges on table
  public.rooms,
  public.players,
  public.questions,
  public.rounds,
  public.submissions,
  public.score_events
  to service_role;
