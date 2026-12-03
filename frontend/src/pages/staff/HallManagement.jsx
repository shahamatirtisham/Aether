
import StaticPage from "../../components/shared/StaticPage";

function HallManagement() {
  return (
    <StaticPage
      role="staff"
      title="Hall Management"
      description="View residential hall and room occupancy."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border rounded-xl p-6">
          <h3 className="text-lg font-semibold">North Hall</h3>
          <p className="text-slate-500 mt-2">120 rooms</p>
          <p className="text-slate-500">200 students</p>

          <div className="h-2 bg-slate-200 rounded-full mt-4">
            <div className="h-2 bg-blue-600 rounded-full w-4/5" />
          </div>
        </div>

        <div className="border rounded-xl p-6">
          <h3 className="text-lg font-semibold">South Hall</h3>
          <p className="text-slate-500 mt-2">100 rooms</p>
          <p className="text-slate-500">150 students</p>

          <div className="h-2 bg-slate-200 rounded-full mt-4">
            <div className="h-2 bg-green-600 rounded-full w-3/5" />
          </div>
        </div>
      </div>
    </StaticPage>
  );
}

export default HallManagement;
