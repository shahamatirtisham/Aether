
import StaticPage from "../../components/shared/StaticPage";

function TeacherReports() {
  return (
    <StaticPage
      role="teacher"
      title="Attendance Reports"
      description="Review attendance summaries for your classes."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-50 rounded-lg p-5">
          <p className="text-sm text-slate-500">Total Classes</p>
          <p className="text-2xl font-bold mt-2">24</p>
        </div>

        <div className="bg-slate-50 rounded-lg p-5">
          <p className="text-sm text-slate-500">Average Attendance</p>
          <p className="text-2xl font-bold mt-2">91%</p>
        </div>

        <div className="bg-slate-50 rounded-lg p-5">
          <p className="text-sm text-slate-500">Students Absent</p>
          <p className="text-2xl font-bold mt-2">22</p>
        </div>
      </div>
    </StaticPage>
  );
}

export default TeacherReports;
