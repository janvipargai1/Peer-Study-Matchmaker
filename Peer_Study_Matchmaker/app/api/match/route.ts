
import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

interface FormData {
  firstName: string;
  lastName: string;
  year: string;
  branch: string;
  strongSubjects: string[];
  helpSubjects: string[];
  studyStyle: string;
  groupSize: string;
  timeSlots: string;
  sessionPreference: string;
  location: string;
  branchPreference: string;
}

interface Student {
  Name: string;
  Year: string;
  Branch: string;
  Preferred_Study_Style: string;
  Group_Size_Preference: string;
  Session_Preference: string;
  Preferred_Study_Location: string;
  Branch_Preference: string;
  Available_Time_Slot: string;
  [subject: string]: string;
}

interface MatchResult {
  name: string;
  similarity: number;
  strongSubjects: string[];
  commonSubjects: string[];
  studyStyle: string;
  year: string;
  branch: string;
}

// ---------------- CSV PARSER ----------------
function parseCSV(csvString: string): Student[] {
  const lines = csvString.split("\n").filter((l) => l.trim() !== "");
  const headers = lines[0].split(",").map((h) => h.trim());

  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim());
    const obj: any = {};
    headers.forEach((h, i) => (obj[h] = values[i] || "0"));
    return obj as Student;
  });
}

// ---------------- COSINE SIM ----------------
function cosineSimilarity(a: number[], b: number[]): number {
  const dot = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));

  if (magA === 0 || magB === 0) return 0;

  let sim = dot / (magA * magB);
  sim = Math.pow(sim, 0.65); // variation curve
  return Math.round(sim * 100);
}

// ---------------- VECTOR BUILDER ----------------
function buildSubjectVector(
  strongSubjects: string[],
  helpSubjects: string[],
  allSubjects: string[],
  student?: Student,
  studyStyle?: string,
  year?: string,
  branch?: string,
  location?: string
): number[] {
  const vector = allSubjects.map((subj) => {
    if (!student) {
      if (strongSubjects.includes(subj)) return 5;
      else if (helpSubjects.includes(subj)) return 2;
      else return 0;
    } else {
      if (student[subj] === "1") return 5;
      else if (student[`${subj}_help`] === "1") return 2;
      else return 0;
    }
  });

  // Add study style
  if (studyStyle && student) vector.push(student.Preferred_Study_Style === studyStyle ? 5 : 0);
  else if (studyStyle) vector.push(5);

  // Add year
  if (year && student) vector.push(student.Year === year ? 5 : 0);
  else if (year) vector.push(5);

  // Add branch
  if (branch && student) vector.push(student.Branch === branch ? 5 : 0);
  else if (branch) vector.push(5);

  // Add preferred location
  if (location && student) vector.push(student.Preferred_Study_Location === location ? 5 : 0);
  else if (location) vector.push(5);

  return vector;
}

// ---------------- POST HANDLER ----------------
export async function POST(request: NextRequest) {
  try {
    const formData: FormData = await request.json();
    if (!formData.firstName) {
      return NextResponse.json({ error: "First Name required" }, { status: 400 });
    }

    const csvPath = path.join(process.cwd(), "backend/model/peer_study_dataset_final.csv");
    const csvData = fs.readFileSync(csvPath, "utf-8");
    const students = parseCSV(csvData);

    const filteredStudents = students.filter(
      (s) => s.Name !== `${formData.firstName} ${formData.lastName}`
    );

    const columns = Object.keys(students[0]);
    const exclude = [
      "Name",
      "Year",
      "Branch",
      "Preferred_Study_Style",
      "Group_Size_Preference",
      "Session_Preference",
      "Preferred_Study_Location",
      "Branch_Preference",
      "Available_Time_Slot",
    ];

    const allSubjects = columns.filter((c) => !exclude.includes(c) && !c.endsWith("_help"));

    const userVec = buildSubjectVector(
      formData.strongSubjects,
      formData.helpSubjects,
      allSubjects,
      undefined,
      formData.studyStyle,
      formData.year,
      formData.branch,
      formData.location
    );

    const matches: MatchResult[] = filteredStudents.map((student) => {
      const studentVec = buildSubjectVector(
        [],
        [],
        allSubjects,
        student,
        formData.studyStyle,
        formData.year,
        formData.branch,
        formData.location
      );

      const similarity = cosineSimilarity(userVec, studentVec);

      const strongSubjects: string[] = [];
      const commonSubjects: string[] = [];

      allSubjects.forEach((subj) => {
        if (student[subj] === "1") strongSubjects.push(subj);
      });

      formData.strongSubjects.forEach((subj) => {
        if (student[subj] === "1") commonSubjects.push(subj);
      });

      return {
        name: student.Name,
        similarity,
        strongSubjects,
        commonSubjects,
        studyStyle: student.Preferred_Study_Style || "",
        year: student.Year || "",
        branch: student.Branch || "",
      };
    });

    const topMatches = matches.sort((a, b) => b.similarity - a.similarity).slice(0, 5);

    return NextResponse.json({ success: true, matches: topMatches });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to process request" }, { status: 500 });
  }
}

// ---------------- GET HANDLER ----------------
export async function GET() {
  return NextResponse.json({ error: "Use POST to submit form" }, { status: 405 });
}
