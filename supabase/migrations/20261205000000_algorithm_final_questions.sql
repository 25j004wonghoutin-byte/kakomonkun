-- アルゴリズムⅡの期末対策を専用の試験として登録する。既存の資格試験の問題は変更しない。
insert into public.exams (code, name, description, updated_at)
values ('algorithm_ii_final', 'アルゴリズムⅡ 期末試験対策', '第5章のサンプル問題を使った期末試験対策', now())
on conflict (code) do nothing;

insert into public.question_categories (code, name, sort_order, updated_at)
values ('algorithm_ii_final_samples', 'アルゴリズム', 100, now())
on conflict (code) do nothing;

with seed(asset_key, topic, choice_count, correct_label, explanation) as (
  values
    ('s1-q01', '入場料の条件分岐', 7, 'カ', null),
    ('s1-q02', '配列の逆順', 4, 'ウ', null),
    ('s1-q03', '単方向リストへの追加', 6, 'ア', null),
    ('s1-q04', '疎行列への変換', 4, 'イ', '行 i を上から、列 j を左から順に調べ、値が 0 でないときだけ、i・j・値をそれぞれ別の配列の末尾に追加します。行番号と列番号は 1 から始まります。

追加される (行, 列, 値) は順に (1, 1, 3)、(2, 2, 2)、(2, 3, 2)、(3, 4, 1)、(3, 5, 3)、(4, 4, 2)、(5, 5, 1) です。

したがって a = {1, 2, 2, 3, 3, 4, 5}、b = {1, 2, 3, 4, 5, 4, 5}、c = {3, 2, 2, 1, 3, 2, 1} となります。正答はイです。'),
    ('s1-q05', '文字が続く割合', 4, 'ウ', '求める割合は、次の文字が f である n の数を、次に文字がある n の数で割ったものです。一般には、分子が words.freq(s1 + s2)、分母が words.freq(s1) − words.freqE(s1) です。単語の末尾にある s1 には次の文字がないので、分母から除きます。

例では、importance に1個、inflation に1個、information に1個、innovation に2個、末尾以外の n があります。この5個のうち、次が f なのは inflation と information の2個なので、割合は 2 ÷ 5 = 0.4 です。

s1 + s2 が一度も現れなければ、プログラムは if 文の else 側で 0 を返します。正答はウです。'),
    ('s2-q01', '変数への代入', 6, 'カ', null),
    ('s2-q02', '3と5の倍数の判定', 5, 'ウ', null),
    ('s2-q03', '配列の累積和', 7, 'カ', null),
    ('s2-q04', '最大公約数', 4, 'エ', null),
    ('s2-q05', '平方根の計算', 7, 'オ', null),
    ('s2-q06', 'ビットの並び替え', 4, 'ア', null),
    ('s2-q07', '再帰による階乗', 6, 'カ', null),
    ('s2-q08', '優先度付きキュー', 4, 'エ', null),
    ('s2-q09', '2分木の巡回', 4, 'ウ', null),
    ('s2-q10', '単方向リストからの削除', 6, 'カ', null),
    ('s2-q11', '値を位置に対応させる整列', 4, 'ア', null),
    ('s2-q12', '文字配列の一致率', 4, 'エ', null),
    ('s2-q13', '2分探索の無限ループ', 4, 'ウ', null),
    ('s2-q14', '順位値の要約', 8, 'ク', null),
    ('s2-q15', 'ゲーム木の評価', 4, 'ア', null),
    ('s2-q16', 'UTF-8への符号化', 9, 'ク', null)
),
questions as (
  insert into public.questions (
    source_key, exam_id, category_id, source_year, source_season, question_no,
    question_text, image_path, explanation, question_type, status, updated_at
  )
  select 'algorithm-ii-final-' || seed.asset_key, exam.id, category.id, 2022,
    'サンプル問題' || substring(seed.asset_key from 2 for 1),
    right(seed.asset_key, 2)::integer,
    'サンプル問題' || substring(seed.asset_key from 2 for 1) || ' 問' ||
      right(seed.asset_key, 2)::integer || '　' || seed.topic,
    '/practice/algorithm-final/' || seed.asset_key || '.webp',
    seed.explanation, 'single_choice', 'published', now()
  from seed
  join public.exams exam on exam.code = 'algorithm_ii_final'
  join public.question_categories category on category.code = 'algorithm_ii_final_samples'
  on conflict (source_key) do update set
    question_text = excluded.question_text,
    image_path = excluded.image_path,
    explanation = excluded.explanation,
    updated_at = excluded.updated_at
  returning id, source_key
)
insert into public.question_choices (question_id, choice_label, choice_text, is_correct, sort_order, updated_at)
select questions.id, label.value, label.value, label.value = seed.correct_label, label.position::integer, now()
from questions
join seed on questions.source_key = 'algorithm-ii-final-' || seed.asset_key
cross join lateral unnest(array['ア','イ','ウ','エ','オ','カ','キ','ク','ケ']::text[])
  with ordinality as label(value, position)
where label.position <= seed.choice_count
on conflict (question_id, choice_label) do update set
  is_correct = excluded.is_correct,
  choice_text = excluded.choice_text,
  updated_at = excluded.updated_at;
