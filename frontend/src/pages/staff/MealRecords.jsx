
import StaticPage from "../../components/shared/StaticPage";

function MealRecords() {
  return (
    <StaticPage
      role="staff"
      title="Meal Records"
      description="View students who have collected their meals."
    >
      <div className="flex flex-wrap gap-3 mb-6">
        <select className="border rounded-lg p-3">
          <option>Breakfast</option>
          <option>Lunch</option>
          <option>Dinner</option>
        </select>

        <input type="date" className="border rounded-lg p-3" />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b text-slate-500 text-sm">
              <th className="p-3">Student ID</th>
              <th className="p-3">Name</th>
              <th className="p-3">Meal</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>

          <tbody>
            <tr className="border-b">
              <td className="p-3">2024001</td>
              <td className="p-3">Student One</td>
              <td className="p-3">Lunch</td>
              <td className="p-3 text-green-600">Collected</td>
            </tr>

            <tr className="border-b">
              <td className="p-3">2024002</td>
              <td className="p-3">Student Two</td>
              <td className="p-3">Lunch</td>
              <td className="p-3 text-green-600">Collected</td>
            </tr>
          </tbody>
        </table>
      </div>
    </StaticPage>
  );
}

export default MealRecords;
