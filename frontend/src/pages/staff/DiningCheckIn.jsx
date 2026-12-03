
import StaticPage from "../../components/shared/StaticPage";

function DiningCheckIn() {
  return (
    <StaticPage
      role="staff"
      title="Dining Check-in"
      description="Validate student eligibility for dining access."
    >
      <div className="max-w-xl">
        <label className="block text-sm font-medium mb-2">
          Student ID
        </label>

        <input
          type="text"
          placeholder="Enter student ID"
          className="w-full border rounded-lg p-3 mb-5"
        />

        <label className="block text-sm font-medium mb-2">
          Meal Period
        </label>

        <select className="w-full border rounded-lg p-3 mb-5">
          <option>Breakfast</option>
          <option>Lunch</option>
          <option>Dinner</option>
        </select>

        <button className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-3 font-semibold">
          Validate Student
        </button>

        <div className="mt-6 bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="font-semibold text-green-700">
            Example Result: Meal Approved
          </p>

          <p className="text-sm text-green-600 mt-1">
            Student is eligible for this meal.
          </p>
        </div>
      </div>
    </StaticPage>
  );
}

export default DiningCheckIn;
