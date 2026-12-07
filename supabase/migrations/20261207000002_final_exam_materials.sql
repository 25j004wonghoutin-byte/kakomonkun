-- 期末テストの原本を、サイトのアクセス制限を通して配信する。
create schema if not exists final_exam_private;
revoke all on schema final_exam_private from public;

create table if not exists final_exam_private.materials (
  exam_code text primary key references public.exams (code),
  pdf bytea not null
);

alter table final_exam_private.materials enable row level security;
