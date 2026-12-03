
import DashboardLayout from "../layouts/DashboardLayout";

function StaticPage({
  role,
  title,
  description,
  children,
}) {
  return (
    <DashboardLayout role={role} title={title}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">
          {title}
        </h1>

        <p className="text-slate-500 mt-2">
          {description}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        {children || (
          <p className="text-slate-500">
            This page is ready for development.
          </p>
        )}
      </div>
    </DashboardLayout>
  );
}

export default StaticPage;
