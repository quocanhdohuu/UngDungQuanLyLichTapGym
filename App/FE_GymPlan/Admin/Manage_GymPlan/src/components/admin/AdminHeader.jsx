import { AdminIcon } from "./AdminControls";
import { getAdminAuth } from "../../utils/auth";
import { useAdminTheme } from "../../utils/theme";

const AdminHeader = ({ pageLabel }) => {
  const admin = getAdminAuth();
  const { theme, toggleTheme } = useAdminTheme();
  const isDark = theme === "dark";
  const displayName = admin?.username
    ? `Admin ${admin.username}`
    : "Admin Quoc Anh";
  const initials = admin?.username
    ? admin.username.slice(0, 2).toUpperCase()
    : "QA";

  return (
    <header className="admin-header">
      <div className="header-title-wrap">
        <span className="header-workspace">WORKSPACE</span>
        <div className="header-crumbs">
          <span>Quản trị viên GYMF0RLIFE</span>
          {pageLabel && (
            <>
              <span aria-hidden="true">/</span>
              <strong className="header-current-page">{pageLabel}</strong>
            </>
          )}
        </div>
      </div>

      <div className="header-actions">
        <label className="admin-search header-search" aria-label="Search">
          <AdminIcon name="search" />
          <input
            type="text"
            value="Tìm nhanh Ctrl + K..."
            readOnly
            aria-label="Search input"
          />
        </label>

        <button
          type="button"
          className="admin-button admin-button--icon header-icon-btn"
          onClick={toggleTheme}
          aria-label={isDark ? "Đang ở giao diện tối — Bấm để chuyển sang sáng" : "Đang ở giao diện sáng — Bấm để chuyển sang tối"}
          title={isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
        >
          <AdminIcon name={isDark ? "moon" : "sun"} />
        </button>

        <button
          type="button"
          className="admin-button admin-button--icon header-icon-btn"
          aria-label="Thông báo"
          title="Thông báo"
        >
          <AdminIcon name="bell" />
        </button>

        <div className="header-user-block">
          <div className="user-avatar-small">{initials}</div>
          <div className="user-meta">
            <span className="user-name">{displayName}</span>
          </div>
          <span className="dropdown-caret">▾</span>
        </div>
      </div>
    </header>
  );
};

export default AdminHeader;
