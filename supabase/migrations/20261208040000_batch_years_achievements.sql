-- Applied to project lnzpkbazdutogwwhasix on 2026-12-08. Keep this file in sync with the database.
-- Batches by passing-out year and group (HOPE Elite / HOPE Batch 2), achievements (competitive programming
-- and hackathons) with their team members, and public competitive-programming ratings on students.

-- ---------- Batches: passing-out year + group ----------
alter table public.batches
  add column year smallint check (year is null or year between 2000 and 2100),
  add column track text check (track is null or track in ('elite', 'batch-2')),
  add column is_sample boolean not null default false;
-- One HOPE Elite and one HOPE Batch 2 per passing-out year
create unique index batches_year_track_key on public.batches (year, track);

update public.batches set year = 2026, track = 'elite' where slug = 'elite';
update public.batches set year = 2027, track = 'batch-2' where slug = 'batch-2';

-- ---------- Competitive programming ratings (public, like skills) ----------
alter table public.students
  add column codeforces_rating smallint check (codeforces_rating is null or codeforces_rating between 0 and 4000),
  add column codechef_rating smallint check (codechef_rating is null or codechef_rating between 0 and 4000),
  add column leetcode_rating smallint check (leetcode_rating is null or leetcode_rating between 0 and 4000);

-- ---------- Achievements: contest results and hackathons ----------
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('competitive-programming', 'hackathon')),
  title text not null,            -- the contest or hackathon, e.g. "ICPC Asia Chennai Regional 2025"
  organiser text,                 -- e.g. "ICPC", "Codeforces", "Ministry of Education"
  result text not null,           -- e.g. "Winner", "Rank 38 of 412 teams"
  position integer check (position is null or position > 0), -- numeric place for sorting; null when not ranked
  achieved_on date,
  team_name text,
  summary text,
  url text,
  image_path text,
  batch_id uuid references public.batches(id) on delete set null,
  is_featured boolean not null default false,
  is_published boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index achievements_category_idx on public.achievements (category, achieved_on desc);
create index achievements_batch_id_idx on public.achievements (batch_id);

create table public.achievement_members (
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  role text,
  primary key (achievement_id, student_id)
);
create index achievement_members_student_id_idx on public.achievement_members (student_id);

grant select on public.achievements, public.achievement_members to anon, authenticated;
grant insert, update, delete on public.achievements, public.achievement_members to authenticated;
grant select, insert, update, delete on public.achievements, public.achievement_members to service_role;

alter table public.achievements enable row level security;
alter table public.achievement_members enable row level security;

create policy "Read published achievements" on public.achievements for select to anon, authenticated
  using (is_published or (select private.is_admin()));
create policy "Admins insert achievements" on public.achievements for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update achievements" on public.achievements for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete achievements" on public.achievements for delete to authenticated
  using ((select private.is_admin()));

-- Members are visible when their achievement is
create policy "Read members of visible achievements" on public.achievement_members for select to anon, authenticated
  using (exists (select 1 from public.achievements a where a.id = achievement_id and (a.is_published or (select private.is_admin()))));
create policy "Admins insert achievement members" on public.achievement_members for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins update achievement members" on public.achievement_members for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins delete achievement members" on public.achievement_members for delete to authenticated
  using ((select private.is_admin()));

-- ---------- Live numbers: add achievement counts ----------
create or replace function public.get_hope_stats()
returns json
language sql
stable
security invoker
set search_path = ''
as $$
  select json_build_object(
    'students', (select count(*) from public.students),
    'batches', (select count(*) from public.batches),
    'placed', (select count(*) from public.students where company is not null),
    'top_package', (select max(package_lpa) from public.students),
    'avg_package', (select round(avg(package_lpa), 1) from public.students where package_lpa is not null),
    'companies', (select count(distinct lower(company)) from public.students where company is not null),
    'projects', (select count(*) from public.projects),
    'events_held', (select count(*) from public.events where coalesce(ends_at, starts_at) < now()),
    'certifications', (select coalesce(sum(cardinality(certifications)), 0) from public.students),
    'contest_results', (select count(*) from public.achievements where category = 'competitive-programming'),
    'hackathons', (select count(*) from public.achievements where category = 'hackathon'),
    'hackathon_wins', (select count(*) from public.achievements where category = 'hackathon' and position = 1)
  );
$$;
grant execute on function public.get_hope_stats() to anon, authenticated;

-- =====================================================================================
-- Sample data (is_sample = true): removed in one click from Admin > Sample data
-- =====================================================================================

-- Ratings for the existing sample students
update public.students set
  leetcode_rating = 1400 + abs(hashtext(full_name)) % 800,
  codechef_rating = case when abs(hashtext(full_name || 'cc')) % 4 = 0 then null else 1350 + abs(hashtext(full_name || 'cc')) % 700 end,
  codeforces_rating = case when abs(hashtext(full_name || 'cf')) % 3 = 0 then null else 1150 + abs(hashtext(full_name || 'cf')) % 800 end
where is_sample and leetcode_rating is null;

-- Sample batches for the other passing-out years
insert into public.batches (slug, name, description, year, track, starts_on, ends_on, sort_order, is_published, is_sample) values
  ('2026-batch-2', 'HOPE Batch 2', 'Third-year students selected in 2025 for data structures, full-stack web development and placement preparation. Passed out in 2026.', 2026, 'batch-2', '2025-07-21', '2026-04-30', 10, true, true),
  ('2027-elite', 'HOPE Elite', 'Final-year students selected for advanced DSA, system design and interview preparation through the 2026-27 placement season.', 2027, 'elite', '2026-07-20', '2027-04-30', 11, true, true),
  ('2028-elite', 'HOPE Elite', 'Third-year students selected for advanced problem solving, competitive programming and project work.', 2028, 'elite', '2026-07-20', '2027-04-30', 12, true, true),
  ('2028-batch-2', 'HOPE Batch 2', 'Third-year students training in programming foundations, data structures and full-stack web development.', 2028, 'batch-2', '2026-07-20', '2027-04-30', 13, true, true),
  ('2029-elite', 'HOPE Elite', 'Second-year students selected for early competitive programming and data structures training.', 2029, 'elite', '2026-07-20', '2027-04-30', 14, true, true),
  ('2029-batch-2', 'HOPE Batch 2', 'Second-year students starting with programming foundations in C and Python, then data structures.', 2029, 'batch-2', '2026-07-20', '2027-04-30', 15, true, true);

-- Sample students for those batches
insert into public.students (batch_id, full_name, skills, certifications, employment, company, package_lpa, is_alumni, is_featured, is_published, is_sample, codeforces_rating, codechef_rating, leetcode_rating)
select b.id, v.full_name, v.skills, v.certs, v.employment, v.company, v.pkg, b.year <= 2026, v.featured, true, true, v.cf, v.cc, v.lc
from (values
  ('2026-batch-2', 'Abinaya Ramesh', array['Java', 'React', 'SQL'], array['Oracle Java SE 11 Developer'], 'working'::text, 'Zoho'::text, 7.5::numeric, false, 1420::smallint, 1650::smallint, 1780::smallint),
  ('2026-batch-2', 'Bharath Kumar S', array['Python', 'Django', 'PostgreSQL'], array['AWS Cloud Practitioner'], 'working', 'Freshworks', 9.0, false, null, 1580, 1702),
  ('2026-batch-2', 'Deepika Murali', array['C++', 'DSA', 'Node.js'], array['Meta Front-End Developer'], 'working', 'Kissflow', 8.2, false, 1388, null, 1655),
  ('2026-batch-2', 'Gowtham Raj', array['Java', 'Spring Boot', 'Docker'], array[]::text[], 'working', 'Hexaware', 5.5, false, null, null, 1540),
  ('2026-batch-2', 'Keerthana Suresh', array['JavaScript', 'React', 'Firebase'], array['Google UX Design'], null, null, null, false, null, null, 1490),
  ('2026-batch-2', 'Logesh Kannan', array['C++', 'Go', 'Linux'], array['Red Hat System Administration I'], 'working', 'Chargebee', 11.0, false, 1655, 1802, 1950),
  ('2027-elite', 'Aishwarya Venkatesan', array['C++', 'System design', 'Java'], array['AWS Solutions Architect Associate'], 'placed', 'Amazon', 26.0, true, 1812, 1945, 2210),
  ('2027-elite', 'Dinesh Babu', array['C++', 'DSA', 'Python'], array[]::text[], 'placed', 'Walmart Global Tech', 21.5, true, 1734, 1880, 2105),
  ('2027-elite', 'Harini Prabhu', array['Java', 'Spring Boot', 'Kafka'], array['Oracle Java SE 17 Developer'], 'placed', 'PayPal', 18.0, true, 1602, 1760, 1985),
  ('2027-elite', 'Karthikeyan M', array['Go', 'Kubernetes', 'PostgreSQL'], array['Certified Kubernetes Application Developer'], null, null, null, false, 1550, 1702, 1890),
  ('2027-elite', 'Nivetha Selvaraj', array['Python', 'Machine learning', 'SQL'], array['TensorFlow Developer Certificate'], 'placed', 'Zoho', 12.0, false, 1477, 1690, 1820),
  ('2027-elite', 'Sabarish Anand', array['C++', 'Rust', 'DSA'], array[]::text[], null, null, null, true, 1905, 2012, 2290),
  ('2028-elite', 'Akash Raghunathan', array['C++', 'DSA', 'React'], array[]::text[], null, null, null, true, 1690, 1850, 2050),
  ('2028-elite', 'Divya Shree K', array['Java', 'DSA', 'SQL'], array['Oracle Java Foundations'], null, null, null, false, 1512, 1720, 1905),
  ('2028-elite', 'Hariharan Senthil', array['Python', 'FastAPI', 'Docker'], array['AWS Cloud Practitioner'], null, null, null, false, 1433, 1610, 1760),
  ('2028-elite', 'Janani Srinivasan', array['C++', 'Graphs', 'Node.js'], array[]::text[], null, null, null, true, 1755, 1902, 2140),
  ('2028-elite', 'Mohammed Irfan', array['JavaScript', 'Next.js', 'PostgreSQL'], array['Meta Back-End Developer'], null, null, null, false, 1380, 1588, 1702),
  ('2028-elite', 'Pooja Lakshmanan', array['C', 'C++', 'Linux'], array[]::text[], null, null, null, false, 1620, 1790, 1960),
  ('2028-batch-2', 'Arun Prasath', array['Python', 'Flask', 'SQL'], array[]::text[], null, null, null, false, null, 1450, 1590),
  ('2028-batch-2', 'Bhavana Ravi', array['HTML', 'CSS', 'JavaScript'], array['freeCodeCamp Responsive Web Design'], null, null, null, false, null, null, 1505),
  ('2028-batch-2', 'Ganesh Moorthy', array['Java', 'OOP', 'MySQL'], array[]::text[], null, null, null, false, 1205, 1402, 1560),
  ('2028-batch-2', 'Kavin Raj', array['C++', 'DSA'], array[]::text[], null, null, null, false, 1310, 1520, 1688),
  ('2028-batch-2', 'Monisha Devi', array['JavaScript', 'React'], array['Meta Front-End Developer'], null, null, null, false, null, 1390, 1540),
  ('2028-batch-2', 'Sriram Balaji', array['Python', 'Pandas', 'SQL'], array['Google Data Analytics'], null, null, null, false, null, null, 1480),
  ('2029-elite', 'Aadhya Narayanan', array['C++', 'DSA'], array[]::text[], null, null, null, false, 1480, 1640, 1830),
  ('2029-elite', 'Barath Vignesh', array['C++', 'Python'], array[]::text[], null, null, null, false, 1395, 1588, 1720),
  ('2029-elite', 'Charumathi S', array['Java', 'DSA'], array[]::text[], null, null, null, false, 1250, 1490, 1650),
  ('2029-elite', 'Eswar Prakash', array['C++', 'Mathematics'], array[]::text[], null, null, null, true, 1602, 1745, 1910),
  ('2029-elite', 'Fathima Zainab', array['Python', 'DSA'], array[]::text[], null, null, null, false, 1320, 1505, 1690),
  ('2029-elite', 'Lokesh Ram', array['C', 'C++'], array[]::text[], null, null, null, false, null, 1420, 1575),
  ('2029-batch-2', 'Anitha Rajendran', array['C', 'Python'], array[]::text[], null, null, null, false, null, null, 1420),
  ('2029-batch-2', 'Dhanush Kumar', array['C', 'HTML', 'CSS'], array[]::text[], null, null, null, false, null, null, 1380),
  ('2029-batch-2', 'Gayathri Mohan', array['Python'], array['Python for Everybody'], null, null, null, false, null, 1310, 1455),
  ('2029-batch-2', 'Jeevan Raj', array['C', 'C++'], array[]::text[], null, null, null, false, null, 1350, 1500),
  ('2029-batch-2', 'Nandhini Kumar', array['Python', 'SQL'], array[]::text[], null, null, null, false, null, null, 1402),
  ('2029-batch-2', 'Vishal Anand', array['C', 'JavaScript'], array[]::text[], null, null, null, false, null, null, 1366)
) as v(slug, full_name, skills, certs, employment, company, pkg, featured, cf, cc, lc)
join public.batches b on b.slug = v.slug;

-- Sample achievements
insert into public.achievements (category, title, organiser, result, position, achieved_on, team_name, summary, batch_id, is_featured, is_sample)
select v.category, v.title, v.organiser, v.result, v.position, v.achieved_on, v.team_name, v.summary, b.id, v.featured, true
from (values
  ('competitive-programming', 'ICPC Asia Chennai Regional 2025', 'ICPC', 'Rank 38 of 412 teams', 38, '2025-12-14'::date, 'HOPE Prime', 'Solved 7 of 12 problems in the onsite regional round.', '2027-elite', true),
  ('competitive-programming', 'ICPC Asia Chennai Regional 2025', 'ICPC', 'Rank 121 of 412 teams', 121, '2025-12-14', 'HOPE Next', 'First regional for the team; solved 5 problems.', '2028-elite', false),
  ('competitive-programming', 'LeetCode Weekly Contest 470', 'LeetCode', 'Rank 96 of 29,000+', 96, '2026-10-12', null, 'All four problems in 41 minutes.', '2027-elite', true),
  ('competitive-programming', 'Codeforces Round 1002 (Div. 2)', 'Codeforces', 'Rank 287', 287, '2026-02-11', null, null, '2027-elite', false),
  ('competitive-programming', 'CodeChef Starters 168 (Div. 2)', 'CodeChef', 'Global rank 112', 112, '2026-01-08', null, null, '2028-elite', false),
  ('competitive-programming', 'TCS CodeVita Season 13', 'TCS', 'Global rank 214, qualified for round 2', 214, '2025-09-20', null, null, '2026-batch-2', false),
  ('competitive-programming', 'Meta Hacker Cup 2025', 'Meta', 'Advanced to round 2', null, '2025-10-04', null, null, '2029-elite', false),
  ('competitive-programming', 'CodeChef Starters 190 (Div. 3)', 'CodeChef', 'Rank 41', 41, '2026-06-18', null, null, '2029-elite', false),
  ('hackathon', 'Smart India Hackathon 2025', 'Ministry of Education', 'Winner', 1, '2025-12-09', 'Byte Brigade', 'A crop disease detection app that works offline for farmers, built in 36 hours.', '2027-elite', true),
  ('hackathon', 'SJCE Hack Day 2026', 'St. Joseph''s College of Engineering', 'First place', 1, '2026-03-21', 'Null Pointers', 'A timetable and room-booking assistant for the campus.', '2028-elite', false),
  ('hackathon', 'Shaastra Hackathon 2026', 'Shaastra, IIT Madras', 'Second place', 2, '2026-01-05', 'Merge Conflict', 'Real-time bus arrival estimates from crowd-sourced GPS pings.', '2028-elite', true),
  ('hackathon', 'Flipkart GRiD 6.0', 'Flipkart', 'National semi-finalist', null, '2025-08-30', 'Stack Smashers', null, '2027-elite', false),
  ('hackathon', 'Amazon ML Challenge 2025', 'Amazon', 'Top 50 of 4,000+ teams', 50, '2025-09-14', 'Gradient Gang', 'Product attribute extraction from catalogue images.', '2027-elite', false)
) as v(category, title, organiser, result, position, achieved_on, team_name, summary, slug, featured)
left join public.batches b on b.slug = v.slug;

insert into public.achievement_members (achievement_id, student_id, role)
select a.id, s.id, m.role
from (values
  ('ICPC Asia Chennai Regional 2025', 'HOPE Prime', 'Sabarish Anand', 'Captain'),
  ('ICPC Asia Chennai Regional 2025', 'HOPE Prime', 'Aishwarya Venkatesan', null),
  ('ICPC Asia Chennai Regional 2025', 'HOPE Prime', 'Dinesh Babu', null),
  ('ICPC Asia Chennai Regional 2025', 'HOPE Next', 'Janani Srinivasan', 'Captain'),
  ('ICPC Asia Chennai Regional 2025', 'HOPE Next', 'Akash Raghunathan', null),
  ('ICPC Asia Chennai Regional 2025', 'HOPE Next', 'Pooja Lakshmanan', null),
  ('LeetCode Weekly Contest 470', '', 'Aishwarya Venkatesan', null),
  ('Codeforces Round 1002 (Div. 2)', '', 'Sabarish Anand', null),
  ('CodeChef Starters 168 (Div. 2)', '', 'Janani Srinivasan', null),
  ('TCS CodeVita Season 13', '', 'Logesh Kannan', null),
  ('Meta Hacker Cup 2025', '', 'Eswar Prakash', null),
  ('CodeChef Starters 190 (Div. 3)', '', 'Eswar Prakash', null),
  ('Smart India Hackathon 2025', 'Byte Brigade', 'Harini Prabhu', 'Lead'),
  ('Smart India Hackathon 2025', 'Byte Brigade', 'Karthikeyan M', null),
  ('Smart India Hackathon 2025', 'Byte Brigade', 'Nivetha Selvaraj', null),
  ('Smart India Hackathon 2025', 'Byte Brigade', 'Dinesh Babu', null),
  ('SJCE Hack Day 2026', 'Null Pointers', 'Akash Raghunathan', 'Lead'),
  ('SJCE Hack Day 2026', 'Null Pointers', 'Mohammed Irfan', null),
  ('SJCE Hack Day 2026', 'Null Pointers', 'Divya Shree K', null),
  ('Shaastra Hackathon 2026', 'Merge Conflict', 'Janani Srinivasan', 'Lead'),
  ('Shaastra Hackathon 2026', 'Merge Conflict', 'Hariharan Senthil', null),
  ('Shaastra Hackathon 2026', 'Merge Conflict', 'Pooja Lakshmanan', null),
  ('Flipkart GRiD 6.0', 'Stack Smashers', 'Aishwarya Venkatesan', 'Lead'),
  ('Flipkart GRiD 6.0', 'Stack Smashers', 'Sabarish Anand', null),
  ('Amazon ML Challenge 2025', 'Gradient Gang', 'Nivetha Selvaraj', 'Lead'),
  ('Amazon ML Challenge 2025', 'Gradient Gang', 'Karthikeyan M', null)
) as m(title, team_name, full_name, role)
join public.achievements a on a.is_sample and a.title = m.title and coalesce(a.team_name, '') = m.team_name
join public.students s on s.is_sample and s.full_name = m.full_name;
