-- Reference data only. No tickets, users or measurements are seeded, so a
-- fresh installation starts with honest empty states.

insert into public.departments (code, name, description, sort_order) values
  ('EST', 'Estate Maintenance', 'Civil works, furniture, classrooms and general upkeep.', 10),
  ('ELE', 'Electrical Services', 'Power supply, lighting, fittings and electrical safety.', 20),
  ('PLB', 'Plumbing & Sanitation', 'Water supply, drainage, washrooms and sanitation.', 30),
  ('ITS', 'IT Services', 'Computers, software, printing and classroom AV equipment.', 40),
  ('NET', 'Network & Infrastructure', 'Campus network, Wi-Fi coverage and internet access.', 50),
  ('HOS', 'Hostel Administration', 'Hostel facilities, wardens and resident services.', 60),
  ('ACA', 'Academic Office', 'Registration, examinations, records and academic requests.', 70)
on conflict (code) do nothing;

insert into public.categories (slug, name, default_department_id, sort_order)
select v.slug, v.name, d.id, v.sort_order
from (values
  ('maintenance', 'Maintenance', 'EST', 10),
  ('electrical', 'Electrical', 'ELE', 20),
  ('plumbing', 'Plumbing', 'PLB', 30),
  ('it_support', 'IT Support', 'ITS', 40),
  ('network', 'Network', 'NET', 50),
  ('hostel', 'Hostel', 'HOS', 60),
  ('academic_administration', 'Academic Administration', 'ACA', 70),
  ('other', 'Other', null, 80)
) as v (slug, name, dept_code, sort_order)
left join public.departments d on d.code = v.dept_code
on conflict (slug) do nothing;

insert into public.locations (name, building_code, sort_order) values
  ('Main Academic Block', 'MAB', 10),
  ('Library', 'LIB', 20),
  ('Computer Centre', 'CC', 30),
  ('Admin Block', 'ADM', 40),
  ('Boys Hostel', 'BH', 50),
  ('Girls Hostel', 'GH', 60),
  ('Sports Complex', 'SPT', 70),
  ('Cafeteria', 'CAF', 80),
  ('Workshop', 'WSH', 90),
  ('Auditorium', 'AUD', 100)
on conflict (building_code) do nothing;

insert into public.sla_policies (category_id, priority, resolution_hours)
select c.id, v.priority::public.ticket_priority, v.hours
from (values
  ('maintenance', 'low', 72), ('maintenance', 'medium', 48), ('maintenance', 'high', 24), ('maintenance', 'urgent', 8),
  ('electrical', 'low', 48), ('electrical', 'medium', 24), ('electrical', 'high', 12), ('electrical', 'urgent', 4),
  ('plumbing', 'low', 48), ('plumbing', 'medium', 24), ('plumbing', 'high', 12), ('plumbing', 'urgent', 4),
  ('it_support', 'low', 72), ('it_support', 'medium', 48), ('it_support', 'high', 24), ('it_support', 'urgent', 8),
  ('network', 'low', 48), ('network', 'medium', 24), ('network', 'high', 12), ('network', 'urgent', 4),
  ('hostel', 'low', 72), ('hostel', 'medium', 48), ('hostel', 'high', 24), ('hostel', 'urgent', 8),
  ('academic_administration', 'low', 120), ('academic_administration', 'medium', 96), ('academic_administration', 'high', 48), ('academic_administration', 'urgent', 24),
  ('other', 'low', 120), ('other', 'medium', 72), ('other', 'high', 48), ('other', 'urgent', 24)
) as v (slug, priority, hours)
join public.categories c on c.slug = v.slug
on conflict (category_id, priority) do nothing;
