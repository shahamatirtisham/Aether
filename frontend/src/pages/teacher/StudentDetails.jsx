
import StaticPage from "../../components/shared/StaticPage";

function StudentDetails() {
  return (
    <StaticPage
      role="teacher"
      title="Student Details"
      description="View student information and attendance history."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <p className="text-sm text-slate-500">Student ID</p>
          <p className="font-semibold">2024001</p>
        </div>

        <div>
          <p className="text-sm text-slate-500">Full Name</p>
          <p className="font-semibold">Student One</p>
        </div>

        <div>
          <p className="text-sm text-slate-500">Department</p>
          <p className="font-semibold">Computer Science</p>
        </div>

        <div>
          <p className="text-sm text-slate-500">Attendance</p>
          <p className="font-semibold">92%</p>
        </div>
      </div>
    </StaticPage>
  );
}

export default StudentDetails;
