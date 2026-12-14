-- ข้อมูลตั้งต้น: ห้อง / แผนก / หัวข้อ (ตามฟอร์มเดิมของ Apps Script)
insert into public.room (name, sort_order) values
  ('ห้องประชุม 1', 1), ('ห้องประชุม 2', 2), ('ห้องประชุม 3', 3), ('ห้องอบรมใหญ่', 4);

insert into public.department (name, abbr, sort_order) values
  ('Accounting', 'ACC', 1), ('Purchasing', 'PU', 2), ('Sales & Marketing', 'MK', 3),
  ('Engineering', 'EN', 4), ('Production', 'PD', 5), ('Tooling', 'TL', 6), ('Safety', 'ST', 7),
  ('Management', 'MG', 8), ('QA/QC', 'QA', 9), ('Human Resources', 'HR', 10), ('Planning', 'PN', 11),
  ('Logistics', 'LG', 12), ('Maintenance', 'MT', 13), ('QMR/DC', 'QMR/DC', 14);

insert into public.topic (name, sort_order) values
  ('ประชุมทีม', 1), ('ประชุมแผนก', 2), ('ประชุมกับลูกค้า', 3), ('ประชุมกับซัพพลายเออร์', 4),
  ('ประชุม คปอ.', 5), ('นำเสนองาน', 6), ('สัมภาษณ์งาน', 7), ('อบรม / Training', 8),
  ('รับเช็ค-วางบิล', 9), ('อื่นๆ', 99);
