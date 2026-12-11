-- Academy wording updates and removal of the Advanced / Basic + Advanced + One-to-One course sections.
UPDATE "Course" SET "title" = 'Market Analysis Mastery' WHERE "title" = 'Financial Market Mastery';
UPDATE "Course" SET "syllabus" = 'Basic to Advanced Syllabus' WHERE "syllabus" IN ('Basic to Advanced Institutional Syllabus', 'Basic to Basic Syllabus');
UPDATE "Course" SET "topics" = array_replace("topics", 'Trading psychology', 'Psychology');
UPDATE "Course" SET "topics" = array_replace("topics", 'Trading Psychology', 'Psychology');
UPDATE "Course" SET "active" = false WHERE "id" IN ('wv-course-advanced', 'wv-course-full-one-to-one');
