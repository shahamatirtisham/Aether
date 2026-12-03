
import StaticPage from "../../components/shared/StaticPage";

function StudentManagement() {
  return (
    <StaticPage
      role="staff"
      title="Student Management"
      description="View student residential and dining information."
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
              <th className="p-3">Hall</th>
              <th className="p-3">Room</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>

          <tbody>
            <tr className="border-b">
              <td className="p-3">2024001</td>
              <td className="p-3">Student One</td>
              <td className="p-3">North Hall</td>
              <td className="p-3">204</td>
              <td className="p-3 text-green-600">Present</td>
            </tr>

            <tr className="border-b">
              <td className="p-3">2024002</td>
              <td className="p-3">Student Two</td>
              <td className="p-3">South Hall</td>
              <td className="p-3">105</td>
              <td className="p-3 text-red-600">Absent</td>
            </tr>
          </tbody>
        </table>
      </div>
    </StaticPage>
  );
}

export default StudentManagement;
