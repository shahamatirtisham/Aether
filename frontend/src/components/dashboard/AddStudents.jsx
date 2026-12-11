
import { useEffect, useState } from "react";
import { format } from "date-fns";
import {
  CalendarDays,
  ImagePlus,
  UserRound,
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

function AddStudents({ onSubmit }) {
  const [dateOfBirth, setDateOfBirth] = useState();
  const [residentialStatus, setResidentialStatus] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [semester, setSemester] = useState("");

  // Create and clean up the photo preview URL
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
      return;
    }

    setPhoto(selectedFile);
  };

  // Remove selected photo
  const removePhoto = () => {
    setPhoto(null);

    const fileInput = document.getElementById("photo");
    if (fileInput) fileInput.value = "";
  };

  // Handle form submission
  const handleSubmit = (event) => {
    event.preventDefault();

    // Date of Birth is selected through a custom calendar,
    // so validate it manually.
    if (!dateOfBirth) {
      alert("Please select the student's date of birth.");
      return;
    }

    const formData = Object.fromEntries(
      new FormData(event.currentTarget).entries()
    );

    formData.dateOfBirth = format(dateOfBirth, "yyyy-MM-dd");
    formData.photo = photo;

    onSubmit?.(formData);
  };

  // Reset form
  const handleReset = () => {
    setDateOfBirth(undefined);
    setResidentialStatus("");
    setSemester("");
    setPhoto(null);
  };

  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-5xl space-y-6 pb-6">

        {/* Page Heading */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Add Student Information
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Enter the student's information to create a new student record.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          onReset={handleReset}
          className="space-y-6"
        >

          {/* ================================= */}
          {/* 01. PERSONAL INFORMATION          */}
          {/* ================================= */}

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Personal Information
              </CardTitle>
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-1 gap-8 md:grid-cols-[1fr_220px]">

                {/* Left column: Personal information fields */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                  {/* Student ID */}
                  <div className="space-y-2">
                    <Label htmlFor="studentId">
                      Student ID <span className="text-destructive">*</span>
                    </Label>

                    <Input
                      id="studentId"
                      name="studentId"
                      placeholder="Enter student ID"
                      required
                    />
                  </div>

                  {/* Full Name */}
                  <div className="space-y-2">
                    <Label htmlFor="fullName">
                      Full Name <span className="text-destructive">*</span>
                    </Label>

                    <Input
                      id="fullName"
                      name="fullName"
                      placeholder="Enter full name"
                      required
                    />
                  </div>

                  {/* Date of Birth */}
                  <div className="space-y-2">
                    <Label>
                      Date of Birth <span className="text-destructive">*</span>
                    </Label>

                    <Popover>
                      <PopoverTrigger asChild className="w-full">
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

                    <input
                      type="hidden"
                      name="dateOfBirth"
                      value={
                        dateOfBirth
                          ? format(dateOfBirth, "yyyy-MM-dd")
                          : ""
                      }
                    />
                  </div>

                  {/* Gender */}
                  <div className="space-y-2">
                    <Label>
                      Gender <span className="text-destructive">*</span>
                    </Label>

                    <Select name="gender" required>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>

                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                </div>

                {/* Right column: Student profile photo */}
                <div className="flex flex-col items-center justify-center gap-4">

                  <Label htmlFor="photo" className="text-center">
                    Profile Photo
                  </Label>

                  {/* Photo Preview */}
                  <div className="flex size-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Student preview"
                        className="size-full object-cover"
                      />
                    ) : (
                      <UserRound className="size-12 text-muted-foreground" />
                    )}
                  </div>

                  {/* Upload button below avatar */}
                  <div className="flex items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => document.getElementById("photo")?.click()}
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
                        aria-label="Remove photo"
                      >
                        <X className="size-4" />
                      </Button>
                    )}

                    <Input
                      id="photo"
                      name="photo"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoChange}
                    />
                  </div>

                </div>

              </div>
            </CardContent>
          </Card>


          {/* ================================= */}
          {/* 02. ACADEMIC INFORMATION          */}
          {/* ================================= */}

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Academic Information
              </CardTitle>
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                {/* Department */}
                <div className="space-y-2">
                  <Label>
                    Department <span className="text-destructive">*</span>
                  </Label>

                  <Select name="department" required>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>

                    <SelectContent>
                      {["CSE", "EEE", "MPE", "CEE", "BTM", "TVE"].map(
                        (department) => (
                          <SelectItem
                            key={department}
                            value={department}
                          >
                            {department}
                          </SelectItem>
                        )
                      )}
                    </SelectContent>
                  </Select>
                </div>

                {/* Program */}
                <div className="space-y-2">
                  <Label htmlFor="program">
                    Program <span className="text-destructive">*</span>
                  </Label>

                  <Input
                    id="program"
                    name="program"
                    placeholder="Enter program"
                    required
                  />
                </div>

                {/* Session */}
                <div className="space-y-2">
                  <Label htmlFor="session">
                    Session <span className="text-destructive">*</span>
                  </Label>

                  <Input
                    id="session"
                    name="session"
                    placeholder="e.g. 2024-2025"
                    required
                  />
                </div>

                {/* Semester */}
                <div className="space-y-2">
                  <Label>
                    Semester <span className="text-destructive">*</span>
                  </Label>

                  <Select
                    name="semester"
                    value={semester}
                    onValueChange={setSemester}
                    required
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select semester" />
                    </SelectTrigger>

                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((semesterOption) => (
                        <SelectItem
                          key={semesterOption}
                          value={String(semesterOption)}
                        >
                          Semester {semesterOption}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

              </div>
            </CardContent>
          </Card>


          {/* ================================= */}
          {/* 03. CONTACT INFORMATION           */}
          {/* ================================= */}

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Contact Information
              </CardTitle>
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                {/* Phone */}
                <div className="space-y-2">
                  <Label htmlFor="phone">
                    Phone <span className="text-destructive">*</span>
                  </Label>

                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    placeholder="Enter phone number"
                    required
                  />
                </div>

                {/* Email */}
                <div className="space-y-2">
                  <Label htmlFor="email">
                    Email <span className="text-destructive">*</span>
                  </Label>

                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="Enter email address"
                    required
                  />
                </div>

              </div>
            </CardContent>
          </Card>


          {/* ================================= */}
          {/* 04. RESIDENTIAL INFORMATION       */}
          {/* ================================= */}

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Residential Information
              </CardTitle>
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                {/* Residential Status */}
                <div className="space-y-2">
                  <Label>
                    Residential Status{" "}
                    <span className="text-destructive">*</span>
                  </Label>

                  <Select
                    name="residentialStatus"
                    value={residentialStatus}
                    onValueChange={setResidentialStatus}
                    required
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
                </div>

                {/* Hall Name */}
                {residentialStatus === "Residential" && (
                  <div className="space-y-2">
                    <Label htmlFor="hallName">
                      Hall Name <span className="text-destructive">*</span>
                    </Label>

                    <Input
                      id="hallName"
                      name="hallName"
                      placeholder="Enter hall name"
                      required
                    />
                  </div>
                )}

              </div>
            </CardContent>
          </Card>


          {/* ================================= */}
          {/* FORM ACTIONS                      */}
          {/* ================================= */}

          <div className="flex flex-wrap justify-end gap-3 border-border pt-5">

            <Button
              type="reset"
              variant="outline"
              size="lg"
            >
              Reset
            </Button>

            <Button
              type="submit"
              size="lg"
            >
              Register Student
            </Button>

          </div>

        </form>
      </div>
    </div>
  );
}

export default AddStudents;
