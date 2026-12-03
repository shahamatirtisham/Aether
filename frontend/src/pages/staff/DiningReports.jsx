
import StaticPage from "../../components/shared/StaticPage";

function DiningReports() {
  return (
    <StaticPage
      role="staff"
      title="Dining Reports"
      description="View meal collection summaries."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-50 rounded-lg p-5">
          <p className="text-sm text-slate-500">Breakfast</p>
          <p className="text-2xl font-bold mt-2">90</p>
          <p className="text-sm text-slate-400">Meals served</p>
        </div>

        <div className="bg-slate-50 rounded-lg p-5">
          <p className="text-sm text-slate-500">Lunch</p>
          <p className="text-2xl font-bold mt-2">185</p>
          <p className="text-sm text-slate-400">Meals served</p>
        </div>

        <div className="bg-slate-50 rounded-lg p-5">
          <p className="text-sm text-slate-500">Dinner</p>
          <p className="text-2xl font-bold mt-2">0</p>
          <p className="text-sm text-slate-400">Meals served</p>
        </div>
      </div>
    </StaticPage>
  );
}

export default DiningReports;
