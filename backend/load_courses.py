import json
from database import SessionLocal
from models import Course

with open("courses.json", encoding="utf-8") as f:
    data = json.load(f)

db = SessionLocal()
added = 0
skipped = 0

for row in data:
    code = row["code"].strip()
    name = row["name"].strip()

    if db.query(Course).filter(Course.course_code == code).first():
        skipped += 1
        continue

    db.add(Course(course_code=code, course_title=name))
    added += 1

db.commit()
db.close()
print(f"Added {added}, skipped {skipped}")