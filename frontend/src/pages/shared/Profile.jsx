
import { Link } from "react-router-dom";

function Profile() {
  return (
    <div className="min-h-screen bg-slate-100 p-6 md:p-10">
      <div className="max-w-3xl mx-auto bg-white rounded-xl shadow-sm border border-slate-200 p-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-slate-800">
            My Profile
          </h1>

          <Link
            to="/login"
            className="text-sm text-blue-600 hover:underline"
          >
            Logout
          </Link>
        </div>

        <div className="flex items-center gap-5 mb-8">
          <div className="w-20 h-20 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-2xl font-bold">
            U
          </div>

          <div>
            <h2 className="text-xl font-semibold">User Name</h2>
            <p className="text-slate-500">user@example.com</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <p className="text-sm text-slate-500">Full Name</p>
            <p className="font-medium mt-1">User Name</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Role</p>
            <p className="font-medium mt-1">Teacher / Staff</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Email</p>
            <p className="font-medium mt-1">user@example.com</p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Account Status</p>
            <p className="font-medium text-green-600 mt-1">Active</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Profile;
