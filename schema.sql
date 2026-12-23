-- SELECT (with LEFT JOIN)
SELECT p.project_id, p.project_title, c.client_name, cat.category_name, p.total_amount, p.status
FROM projects p
LEFT JOIN clients c ON p.client_id = c.client_id
LEFT JOIN categories cat ON p.category_id = cat.category_id;

-- INSERT
INSERT INTO projects (client_id, category_id, project_title, deadline, total_amount, status)
VALUES (1, 1, 'Portfolio Redesign', '2026-12-28', 1800.00, 'In Progress');

-- UPDATE
UPDATE projects
SET status = 'Completed', total_amount = 1800.00
WHERE project_id = 1;

-- DELETE
DELETE FROM projects
WHERE project_id = 4;