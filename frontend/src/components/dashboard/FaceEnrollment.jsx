
import { useEffect, useRef, useState } from "react";

import {
  Search,
  Camera,
  CameraOff,
  ImagePlus,
  UserRound,
  LoaderCircle,
  CheckCircle2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
} from "@/components/ui/card";

function FaceEnrollment({ onSearch, onEnroll }) {
  const [studentId, setStudentId] = useState("");
  const [student, setStudent] = useState(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Create and clean up captured photo preview URL
  useEffect(() => {
    if (!capturedPhoto) {
      setPhotoPreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(capturedPhoto);
    setPhotoPreview(previewUrl);

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [capturedPhoto]);

  // Stop camera when component is unmounted
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          track.stop();
        });
      }
    };
  }, []);

  // Search student by Student ID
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
      setSuccess("");
      setStudent(null);
      setCapturedPhoto(null);

      const result = await onSearch(trimmedId);

      if (!result) {
        setError("No student record found with this Student ID.");
        return;
      }

      setStudent(result);
    } catch (err) {
      setError(
        err.message || "Something went wrong while retrieving student information."
      );
    } finally {
      setLoading(false);
    }
  };

  // Turn camera on
  const startCamera = async () => {
    try {
      setCameraError("");

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Camera access is not supported by this browser. Use HTTPS or localhost."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraOn(true);
    } catch (err) {
      setCameraError(
        err.message || "Unable to access the camera. Please check camera permissions."
      );
      setCameraOn(false);
    }
  };

  // Turn camera off
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });

      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setCameraOn(false);
  };

  // Capture photo from camera
  const capturePhoto = () => {
    const video = videoRef.current;

    if (!video || !video.videoWidth) {
      setCameraError("Camera is not ready yet. Please try again.");
      return;
    }

    const canvas = document.createElement("canvas");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");

    if (!context) {
      setCameraError("Unable to capture the photo.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("Unable to process the captured photo.");
          return;
        }

        const photoFile = new File(
          [blob],
          `student-face-${student?.studentId || "capture"}.jpg`,
          { type: "image/jpeg" }
        );

        setCapturedPhoto(photoFile);
        setCameraError("");
        setError("");
        setSuccess("");
      },
      "image/jpeg",
      0.9
    );
  };

  // Submit captured photo for face enrollment
  const handleEnroll = async () => {
    if (!student) {
      setError("Please search for a student first.");
      return;
    }

    if (!capturedPhoto) {
      setError("Please capture a photo before enrolling the face.");
      return;
    }

    if (!onEnroll) {
      setError("Face enrollment is not connected to the backend yet.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await onEnroll({
        studentId: student.studentId,
        photo: capturedPhoto,
      });

      setSuccess("Student face has been enrolled successfully.");
      setCapturedPhoto(null);
    } catch (err) {
      setError(
        err.message || "Something went wrong while enrolling the student's face."
      );
    } finally {
      setSaving(false);
    }
  };

  const displayValue = (value) => {
    return value !== undefined && value !== null && value !== ""
      ? value
      : "Not provided";
  };

  const checkCameras = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();

      const cameras = devices.filter(
        (device) => device.kind === "videoinput"
      );

      console.log("Available cameras:", cameras);
      alert(`Cameras detected: ${cameras.length}`);
    } catch (error) {
      console.error("Camera check failed:", error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div>
        <h1 className="text-2xl font-semibold">
          Face Enrollment
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          Enroll students for face recognition.
        </p>
      </div>

      {/* Main Enrollment Container */}
      <Card className="rounded-2xl">
        <CardContent className="p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-10">

            {/* Left Side: Student Details */}
            <div className="space-y-5">
              <h2 className="text-lg font-semibold">
                Student Details
              </h2>

              {/* Student ID Search */}
              <form
                onSubmit={handleSearch}
                className="flex flex-col gap-3 sm:flex-row"
              >
                <div className="flex-1">
                  <Input
                    id="studentId"
                    name="studentId"
                    placeholder="Enter Student ID"
                    value={studentId}
                    onChange={(event) =>
                      setStudentId(event.target.value)
                    }
                  />
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  size="lg"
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

              {/* Student Information */}
              {student ? (
                <div className="space-y-5 rounded-xl border p-4 sm:p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted">
                      {student.photoUrl ||
                      student.profilePhotoUrl ||
                      (typeof student.photo === "string"
                        ? student.photo
                        : null) ? (
                        <img
                          src={
                            student.photoUrl ||
                            student.profilePhotoUrl ||
                            student.photo
                          }
                          alt={student.fullName || "Student"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <UserRound className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="font-semibold">
                        {displayValue(student.fullName)}
                      </p>

                      <p className="text-sm text-muted-foreground">
                        {displayValue(student.studentId)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <p className="text-sm text-muted-foreground">
                        Name
                      </p>
                      <p className="text-sm font-medium">
                        {displayValue(student.fullName)}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-muted-foreground">
                        Department
                      </p>
                      <p className="text-sm font-medium">
                        {displayValue(student.department)}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-muted-foreground">
                        Session
                      </p>
                      <p className="text-sm font-medium">
                        {displayValue(student.session)}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-muted-foreground">
                        Residential Status
                      </p>
                      <p className="text-sm font-medium">
                        {displayValue(student.residentialStatus)}
                      </p>
                    </div>
                  </div>

                  {/* Existing Enrollment Status */}
                  <div className="border-t pt-4">
                    <p className="text-sm text-muted-foreground">
                      Face Enrollment Status
                    </p>

                    <div className="mt-2">
                      {student.faceEnrolled ? (
                        <span className="inline-flex items-center gap-2 text-sm font-medium text-green-600">
                          <CheckCircle2 className="h-4 w-4" />
                          Already enrolled
                        </span>
                      ) : (
                        <span className="text-sm font-medium text-muted-foreground">
                          Not enrolled
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 px-4 text-center">
                  <UserRound className="mb-3 h-12 w-12 text-muted-foreground/50" />

                  <p className="text-sm font-medium">
                    No Student Selected
                  </p>

                  <p className="mt-1 text-sm text-muted-foreground">
                    Search using a Student ID to retrieve student details.
                  </p>
                </div>
              )}
            </div>

            {/* Right Side: Camera Preview */}
            <div className="space-y-5">
              <h2 className="text-lg font-semibold">
                Camera Preview
              </h2>

              {/* Camera Display */}
              <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border bg-muted">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${
                    cameraOn ? "block" : "hidden"
                  }`}
                />

                {!cameraOn && (
                  <div className="flex flex-col items-center gap-3 text-muted-foreground">
                    <Camera className="h-16 w-16 opacity-40" />

                    <p className="text-sm font-medium">
                      Camera is turned off
                    </p>

                    <p className="text-xs">
                      Turn on the camera to begin.
                    </p>
                  </div>
                )}

                {/* Camera Status */}
                <div className="absolute left-3 top-3">
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
                      cameraOn
                        ? "bg-green-600 text-white"
                        : "bg-background/90 text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        cameraOn ? "bg-white" : "bg-muted-foreground"
                      }`}
                    />
                    {cameraOn ? "Camera On" : "Camera Off"}
                  </span>
                </div>
              </div>

              {/* Camera Error */}
              {cameraError && (
                <p className="text-sm text-destructive" role="alert">
                  {cameraError}
                </p>
              )}

              {/* Captured Photo Preview */}
              {photoPreview && (
                <div className="flex items-center gap-4 rounded-xl border p-3">
                  <img
                    src={photoPreview}
                    alt="Captured student face"
                    className="h-16 w-16 rounded-lg border object-cover"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      Photo Captured
                    </p>

                    <p className="text-xs text-muted-foreground">
                      Ready for enrollment.
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCapturedPhoto(null)}
                  >
                    Remove
                  </Button>
                </div>
              )}

              {/* Camera Controls */}
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="flex-1"
                  disabled={!cameraOn || !student}
                  onClick={capturePhoto}
                >
                  <ImagePlus className="mr-2 h-4 w-4" />
                  Capture Photo
                </Button>

                <Button
                  type="button"
                  size="lg"
                  variant={cameraOn ? "destructive" : "default"}
                  className="flex-1"
                  onClick={cameraOn ? stopCamera : startCamera}
                >
                  {cameraOn ? (
                    <>
                      <CameraOff className="mr-2 h-4 w-4" />
                      Camera Turn Off
                    </>
                  ) : (
                    <>
                      <Camera className="mr-2 h-4 w-4" />
                      Camera Turn On
                    </>
                  )}
                </Button>

                  <Button onClick={checkCameras}>
                    Check Available Cameras
                  </Button>

              </div>

              {/* Enroll Button */}
              {capturedPhoto && (
                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  disabled={saving || !student}
                  onClick={handleEnroll}
                >
                  {saving ? (
                    <>
                      <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                      Enrolling...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Enroll Face
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* General Messages */}
          {error && (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mt-6 flex items-center gap-2 rounded-lg border border-green-600/30 bg-green-600/5 px-4 py-3 text-sm text-green-700 dark:text-green-400"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {success}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default FaceEnrollment;
