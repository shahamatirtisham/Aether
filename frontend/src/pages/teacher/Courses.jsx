
import StaticPage from "../../components/shared/StaticPage";

function Courses() {
  return (
    <StaticPage
      role="teacher"
      title="Courses"
      description="View your assigned courses and class groups."
    >
      <div className="space-y-4">
        <div className="border rounded-lg p-4">
          <h3 className="font-semibold">Introduction to Programming</h3>
          <p className="text-sm text-slate-500 mt-1">
            CSE 101 · 60 students
          </p>
        </div>

        <div className="border rounded-lg p-4">
          <h3 className="font-semibold">Data Structures</h3>
          <p className="text-sm text-slate-500 mt-1">
            CSE 202 · 45 students
          </p>
        </div>
      </div>
    </StaticPage>
  );
}

export default Courses;
