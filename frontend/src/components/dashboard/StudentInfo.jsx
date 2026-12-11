
import { useState } from "react";

import { format, parseISO } from "date-fns";
import { Search, UserRound, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function StudentInfo({ onSearch }) {
  const [studentId, setStudentId] = useState("");
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (event) => {
    event.preventDefault();

    const trimmedId = studentId.trim();

    if (!trimmedId) {
      setError("Please enter a Student ID.");
      setStudent(null);
      return;
    }

    if (!onSearch) {
      setError("Student search is not connected to the database yet.");
      setStudent(null);
      return;
    }

    try {
      setLoading(true);
      setError("");
      setStudent(null);

      const result = await onSearch(trimmedId);

      if (!result) {
        setError("No student record found with this Student ID.");
        return;
      }

      setStudent(result);
    } catch (err) {
      setError(
        err.message ||
          "Something went wrong while retrieving the student record."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return "Not provided";

    try {
      const parsedDate = parseISO(date);

      if (Number.isNaN(parsedDate.getTime())) {
        return date;
      }

      return format(parsedDate, "PPP");
    } catch {
      return date;
    }
  };

  const displayValue = (value) => {
    return value !== undefined && value !== null && value !== ""
      ? value
      : "Not provided";
  };

  const profilePhoto =
    typeof student?.photoUrl === "string"
      ? student.photoUrl
      : typeof student?.profilePhotoUrl === "string"
        ? student.profilePhotoUrl
        : typeof student?.photo === "string"
          ? student.photo
          : null;

  const fields = [
    { label: "Student ID", value: student?.studentId },
    { label: "Full Name", value: student?.fullName },
    {
      label: "Date of Birth",
      value: formatDate(student?.dateOfBirth),
    },
    { label: "Gender", value: student?.gender },
    { label: "Department", value: student?.department },
    { label: "Program", value: student?.program },
    { label: "Session", value: student?.session },
    {
      label: "Semester",
      value: student?.semester
        ? `Semester ${student.semester}`
        : null,
    },
    { label: "Phone Number", value: student?.phone },
    { label: "Email Address", value: student?.email },
    {
      label: "Residential Status",
      value: student?.residentialStatus,
    },
    ...(student?.residentialStatus === "Residential"
      ? [{ label: "Hall Name", value: student?.hallName }]
      : []),
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 pb-6">
      {/* Page Heading */}
      <div>
        <h1 className="text-2xl font-semibold">
          Student Information
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          Retrieve student information from the system using the Student ID.
        </p>
      </div>

      {/* Student Search */}
      <Card>

        <CardContent className="p-5">
          <form
            onSubmit={handleSearch}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-2">
              <label
                htmlFor="studentId"
                className="block text-sm font-medium"
              >
                Student ID
              </label>

              <Input
                id="studentId"
                name="studentId"
                type="text"
                placeholder="Enter student ID"
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
              />
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={loading}
              className="w-full sm:w-auto"
            >
              {loading ? (
                <>
                  <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  Search
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Student Information */}
      {student && (
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="text-lg">
              Student Information
            </CardTitle>
          </CardHeader>

          <CardContent className="p-5 pt-0 sm:p-6 sm:pt-0">
            {/* Profile Section */}
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
              {/* Profile Photo */}
              <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                {profilePhoto ? (
                  <img
                    src={profilePhoto}
                    alt={student.fullName || "Student profile"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserRound className="h-14 w-14 text-muted-foreground" />
                )}
              </div>

              {/* Student Basic Information */}
              <div className="space-y-1 text-center sm:pt-2 sm:text-left">
                <h2 className="text-xl font-semibold">
                  {displayValue(student.fullName)}
                </h2>

                <p className="text-sm text-muted-foreground">
                  Student ID: {displayValue(student.studentId)}
                </p>

                <p className="text-sm text-muted-foreground">
                  {displayValue(student.department)}
                </p>
              </div>
            </div>

            {/* Student Details */}
            <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-5 border-t pt-6 sm:grid-cols-2 lg:grid-cols-3">
              {fields.map((field) => (
                <div
                  key={field.label}
                  className="min-w-0 space-y-1"
                >
                  <p className="text-sm text-muted-foreground">
                    {field.label}
                  </p>

                  <p className="break-words text-sm font-medium">
                    {displayValue(field.value)}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default StudentInfo;
