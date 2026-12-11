-- Grant server-only service_role privileges on all Milestone 2 tables
-- Run this in Supabase SQL Editor if you already ran 0001_initial_schema.sql

grant usage on schema public to service_role;

grant all privileges on table
  public.rooms,
  public.players,
  public.questions,
  public.rounds,
  public.submissions,
  public.score_events
  to service_role;
