
import { useEffect, useState } from "react";
import { format } from "date-fns";

import {
  CalendarDays,
  ImagePlus,
  UserRound,
  Search,
  Save,
  RotateCcw,
  LoaderCircle,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { Calendar } from "@/components/ui/calendar";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";


function EditStudents({ onSearch, onUpdate }) {
  const [studentId, setStudentId] = useState("");
  const [student, setStudent] = useState(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const initialFormData = {
    fullName: "",
    gender: "",
    department: "",
    program: "",
    session: "",
    semester: "",
    phone: "",
    email: "",
    residentialStatus: "",
    hallName: "",
  };

  const [formData, setFormData] = useState(initialFormData);

  const [dateOfBirth, setDateOfBirth] = useState();
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");


  // Create and clean up updated photo preview
  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(photo);
    setPhotoPreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [photo]);


  // Handle photo selection
  const handlePhotoChange = (event) => {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      event.target.value = "";
      setError("Please select a valid image file.");
      return;
    }

    setError("");
    setPhoto(selectedFile);
  };


  // Remove selected photo
  const removePhoto = () => {
    setPhoto(null);

    const fileInput = document.getElementById("updatedPhoto");
    if (fileInput) fileInput.value = "";
  };


  // Handle text input changes
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };


  // Handle dropdown changes
  const handleSelectChange = (name, value) => {
    setFormData((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "residentialStatus" && value === "Non-Residential"
        ? { hallName: "" }
        : {}),
    }));
  };


  // Reset updated information
  const handleReset = () => {
    setFormData(initialFormData);
    setDateOfBirth(undefined);
    setPhoto(null);
    setSuccess("");

    const fileInput = document.getElementById("updatedPhoto");
    if (fileInput) fileInput.value = "";
  };


  // Search student using Student ID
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
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccess("");
      setStudent(null);
      handleReset();

      const result = await onSearch(trimmedId);

      if (!result) {
        setError("No student record found with this Student ID.");
        return;
      }

      setStudent(result);
    } catch (err) {
      setError(err.message || "Unable to retrieve student information.");
    } finally {
      setLoading(false);
    }
  };


  // Submit updated information
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!student) return;

    if (!onUpdate) {
      setError("Student update is not connected to the database yet.");
      return;
    }

    const updatedFields = Object.fromEntries(
      Object.entries(formData).filter(
        ([, value]) => value !== ""
      )
    );

    if (dateOfBirth) {
      updatedFields.dateOfBirth = format(dateOfBirth, "yyyy-MM-dd");
    }

    if (photo) {
      updatedFields.photo = photo;
    }

    // Require Hall Name when changing to Residential
    if (
      formData.residentialStatus === "Residential" &&
      !formData.hallName.trim()
    ) {
      setError("Please enter the updated Hall Name.");
      return;
    }

    if (
      formData.residentialStatus === "Non-Residential"
    ) {
      updatedFields.hallName = "";
    }

    if (Object.keys(updatedFields).length === 0) {
      setError("Please enter at least one updated field.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await onUpdate(student.studentId, updatedFields);

      const updatedStudent = await onSearch(student.studentId);

      if (updatedStudent) {
        setStudent(updatedStudent);
      }

      handleReset();
      setSuccess("Student information updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update student information.");
    } finally {
      setSaving(false);
    }
  };


  // Display current information safely
  const displayValue = (value) => {
    return value !== undefined && value !== null && value !== ""
      ? value
      : "Not provided";
  };


  // Format current date of birth
  const getCurrentDate = () => {
    if (!student?.dateOfBirth) return "Not provided";

    const value = student.dateOfBirth;
    const parsedDate =
      typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T00:00:00`)
        : new Date(value);

    if (Number.isNaN(parsedDate.getTime())) return value;

    return format(parsedDate, "PPP");
  };


  // Current profile photo
  const currentPhoto =
    typeof student?.photoUrl === "string"
      ? student.photoUrl
      : typeof student?.profilePhotoUrl === "string"
        ? student.profilePhotoUrl
        : typeof student?.photo === "string"
          ? student.photo
          : "";


  // Reusable current information display
  const CurrentValue = ({ label, value }) => (
    <div className="space-y-2">
      <Label>{label}</Label>

      <div className="flex min-h-9 items-center break-words rounded-md border bg-muted/50 px-3 py-2 text-sm">
        {displayValue(value)}
      </div>
    </div>
  );


  // Reusable text input
  const TextField = ({ label, name, type = "text", placeholder }) => (
    <div className="space-y-2">
      <Label htmlFor={`updated-${name}`}>{label}</Label>

      <Input
        id={`updated-${name}`}
        name={name}
        type={type}
        value={formData[name]}
        onChange={handleChange}
        placeholder={placeholder || `Enter ${label.toLowerCase()}`}
      />
    </div>
  );


  // Reusable comparison row
  const ComparisonRow = ({ label, currentValue, children }) => (
    <div className="grid grid-cols-1 gap-4 border-b pb-5 sm:grid-cols-2 sm:gap-6">
      <CurrentValue label={label} value={currentValue} />

      <div className="space-y-2">
        {children}
      </div>
    </div>
  );


  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-5xl space-y-6 pb-6">

        {/* Page Heading */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Edit Students
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Search for a student and update their information.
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
                <Label htmlFor="searchStudentId">
                  Student ID
                </Label>

                <Input
                  id="searchStudentId"
                  value={studentId}
                  onChange={(event) => setStudentId(event.target.value)}
                  placeholder="Enter student ID"
                />
              </div>

              <Button type="submit" size="lg" disabled={loading}>
                {loading ? (
                  <>
                    <LoaderCircle className="mr-2 size-4 animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <Search className="mr-2 size-4" />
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


        {/* Success Message */}
        {success && (
          <div
            role="status"
            className="rounded-lg border border-green-500/30 bg-green-500/5 px-4 py-3 text-sm text-green-700"
          >
            {success}
          </div>
        )}


        {/* Student Information */}
        {student && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Student Information
              </CardTitle>
            </CardHeader>

            <CardContent>

              <form onSubmit={handleSubmit} className="space-y-6">

                {/* Column Headings */}
                <div className="grid grid-cols-1 gap-4 border-b pb-4 sm:grid-cols-2 sm:gap-6">
                  <h3 className="font-semibold">
                    Current Information
                  </h3>

                  <h3 className="font-semibold">
                    Updated Information
                  </h3>
                </div>


                {/* Profile Photo */}
                <div className="grid grid-cols-1 gap-4 border-b pb-5 sm:grid-cols-2 sm:gap-6">

                  {/* Current Photo */}
                  <div className="space-y-2">
                    <Label>Profile Photo</Label>

                    <div className="flex size-40 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                      {currentPhoto ? (
                        <img
                          src={currentPhoto}
                          alt="Current student profile"
                          className="size-full object-cover"
                        />
                      ) : (
                        <UserRound className="size-12 text-muted-foreground" />
                      )}
                    </div>
                  </div>


                  {/* Updated Photo */}
                  <div className="flex flex-col items-start gap-4">
                    <Label>Updated Profile Photo</Label>

                    <div className="flex size-40 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                      {photoPreview ? (
                        <img
                          src={photoPreview}
                          alt="Updated student preview"
                          className="size-full object-cover"
                        />
                      ) : (
                        <UserRound className="size-12 text-muted-foreground" />
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          document.getElementById("updatedPhoto")?.click()
                        }
                      >
                        <ImagePlus className="mr-2 size-4" />
                        Upload Photo
                      </Button>

                      {photo && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={removePhoto}
                          aria-label="Remove updated photo"
                        >
                          <X className="size-4" />
                        </Button>
                      )}

                      <Input
                        id="updatedPhoto"
                        name="photo"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoChange}
                      />
                    </div>
                  </div>
                </div>


                {/* Full Name */}
                <ComparisonRow
                  label="Full Name"
                  currentValue={student.fullName}
                >
                  <TextField label="Full Name" name="fullName" />
                </ComparisonRow>


                {/* Date of Birth */}
                <ComparisonRow
                  label="Date of Birth"
                  currentValue={getCurrentDate()}
                >
                  <Label>Date of Birth</Label>

                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="secondary"
                        className="w-full justify-start text-left font-normal"
                      >
                        <CalendarDays className="mr-2 size-4" />

                        {dateOfBirth
                          ? format(dateOfBirth, "PPP")
                          : "Select date of birth"}
                      </Button>
                    </PopoverTrigger>

                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={dateOfBirth}
                        onSelect={setDateOfBirth}
                        disabled={(date) => date > new Date()}
                        captionLayout="dropdown"
                        startMonth={new Date(1950, 0)}
                        endMonth={new Date()}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </ComparisonRow>


                {/* Gender */}
                <ComparisonRow
                  label="Gender"
                  currentValue={student.gender}
                >
                  <Label>Gender</Label>

                  <Select
                    value={formData.gender}
                    onValueChange={(value) =>
                      handleSelectChange("gender", value)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="Male">Male</SelectItem>
                      <SelectItem value="Female">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </ComparisonRow>


                {/* Department */}
                <ComparisonRow
                  label="Department"
                  currentValue={student.department}
                >
                  <Label>Department</Label>

                  <Select
                    value={formData.department}
                    onValueChange={(value) =>
                      handleSelectChange("department", value)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>

                    <SelectContent>
                      {["CSE", "EEE", "MPE", "CEE", "BTM", "TVE"].map(
                        (department) => (
                          <SelectItem key={department} value={department}>
                            {department}
                          </SelectItem>
                        )
                      )}
                    </SelectContent>
                  </Select>
                </ComparisonRow>


                {/* Program */}
                <ComparisonRow
                  label="Program"
                  currentValue={student.program}
                >
                  <TextField label="Program" name="program" />
                </ComparisonRow>


                {/* Session */}
                <ComparisonRow
                  label="Session"
                  currentValue={student.session}
                >
                  <TextField
                    label="Session"
                    name="session"
                    placeholder="e.g. 2024-2025"
                  />
                </ComparisonRow>


                {/* Semester */}
                <ComparisonRow
                  label="Semester"
                  currentValue={student.semester}
                >
                  <Label>Semester</Label>

                  <Select
                    value={formData.semester}
                    onValueChange={(value) =>
                      handleSelectChange("semester", value)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select semester" />
                    </SelectTrigger>

                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map(
                        (semesterOption) => (
                          <SelectItem
                            key={semesterOption}
                            value={String(semesterOption)}
                          >
                            Semester {semesterOption}
                          </SelectItem>
                        )
                      )}
                    </SelectContent>
                  </Select>
                </ComparisonRow>


                {/* Phone */}
                <ComparisonRow
                  label="Phone"
                  currentValue={student.phone}
                >
                  <TextField
                    label="Phone"
                    name="phone"
                    type="tel"
                    placeholder="Enter phone number"
                  />
                </ComparisonRow>


                {/* Email */}
                <ComparisonRow
                  label="Email"
                  currentValue={student.email}
                >
                  <TextField
                    label="Email"
                    name="email"
                    type="email"
                    placeholder="Enter email address"
                  />
                </ComparisonRow>


                {/* Residential Status */}
                <ComparisonRow
                  label="Residential Status"
                  currentValue={student.residentialStatus}
                >
                  <Label>Residential Status</Label>

                  <Select
                    value={formData.residentialStatus}
                    onValueChange={(value) =>
                      handleSelectChange("residentialStatus", value)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select residential status" />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="Residential">
                        Residential
                      </SelectItem>

                      <SelectItem value="Non-Residential">
                        Non-Residential
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </ComparisonRow>


                {/* Hall Name */}
                {(student.residentialStatus === "Residential" ||
                  formData.residentialStatus === "Residential") && (
                  <ComparisonRow
                    label="Hall Name"
                    currentValue={student.hallName}
                  >
                    <TextField
                      label="Hall Name"
                      name="hallName"
                      placeholder="Enter hall name"
                    />
                  </ComparisonRow>
                )}


                {/* Form Actions */}
                <div className="flex flex-wrap justify-end gap-3 border-border pt-5">

                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={handleReset}
                  >
                    <RotateCcw className="mr-2 size-4" />
                    Reset
                  </Button>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <LoaderCircle className="mr-2 size-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 size-4" />
                        Submit
                      </>
                    )}
                  </Button>

                </div>

              </form>
            </CardContent>
          </Card>
        )}

      </div>
    </div>
  );
}

export default EditStudents;
