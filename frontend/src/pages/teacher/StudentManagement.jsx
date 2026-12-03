
import { Link } from "react-router-dom";
import StaticPage from "../../components/shared/StaticPage";

function StudentManagement() {
  return (
    <StaticPage
      role="teacher"
      title="Student Management"
      description="View students assigned to your classes."
    >
      <input
        type="text"
        placeholder="Search by student ID or name"
        className="w-full max-w-md border rounded-lg p-3 mb-6"
      />

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b text-slate-500 text-sm">
              <th className="p-3">Student ID</th>
              <th className="p-3">Name</th>
              <th className="p-3">Department</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>

          <tbody>
            <tr className="border-b">
              <td className="p-3">2024001</td>
              <td className="p-3">Student One</td>
              <td className="p-3">Computer Science</td>
              <td className="p-3">
                <Link
                  to="/teacher/students/2024001"
                  className="text-blue-600 hover:underline"
                >
                  View Details
                </Link>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </StaticPage>
  );
}

export default StudentManagement;
