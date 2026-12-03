
import StaticPage from "../../components/shared/StaticPage";

function Attendance() {
  return (
    <StaticPage
      role="teacher"
      title="Attendance"
      description="Take and manage classroom attendance."
    >
      <div className="flex flex-wrap gap-3 mb-6">
        <select className="border rounded-lg p-3 text-slate-700">
          <option>Select Course</option>
          <option>Introduction to Programming</option>
          <option>Data Structures</option>
        </select>

        <input
          type="date"
          className="border rounded-lg p-3 text-slate-700"
        />

        <button className="bg-blue-600 text-white px-5 py-3 rounded-lg">
          Start Attendance
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b text-slate-500 text-sm">
              <th className="p-3">Student ID</th>
              <th className="p-3">Student Name</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>

          <tbody>
            <tr className="border-b">
              <td className="p-3">2024001</td>
              <td className="p-3">Student One</td>
              <td className="p-3 text-green-600">Present</td>
            </tr>

            <tr className="border-b">
              <td className="p-3">2024002</td>
              <td className="p-3">Student Two</td>
              <td className="p-3 text-red-600">Absent</td>
            </tr>
          </tbody>
        </table>
      </div>
    </StaticPage>
  );
}

export default Attendance;
