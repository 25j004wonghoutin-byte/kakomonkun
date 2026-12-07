-- 複数選択式の回答を保存する。既存の単一選択式は従来の選択肢IDを使う。
alter table public.practice_answers
  add column if not exists selected_choice_ids uuid[] not null default '{}'::uuid[];
