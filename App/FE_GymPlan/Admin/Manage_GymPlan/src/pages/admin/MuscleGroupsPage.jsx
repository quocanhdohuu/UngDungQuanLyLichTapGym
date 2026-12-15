import { useEffect, useMemo, useState } from "react";
import {
  AdminIcon,
  AdminSearchInput,
} from "../../components/admin/AdminControls";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import AdminPagination from "../../components/admin/AdminPagination";
import { requestJson } from "../../utils/api";

const PAGE_SIZE = 8;

const emptyForm = {
  groupName: "",
  function: "",
};

function MuscleGroupsPage() {
  const [muscleGroups, setMuscleGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [formMode, setFormMode] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const loadMuscleGroups = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await requestJson("/musclegroups");
      setMuscleGroups(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Không thể tải danh sách nhóm cơ.");
      setMuscleGroups([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const initLoad = async () => {
      try {
        const data = await requestJson("/musclegroups");
        if (active) {
          setMuscleGroups(Array.isArray(data) ? data : []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Không thể tải danh sách nhóm cơ.");
          setMuscleGroups([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    initLoad();
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return muscleGroups;
    return muscleGroups.filter((item) =>
      [item.groupId, item.groupName, item.function]
        .filter((value) => value !== null && value !== undefined)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [muscleGroups, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const page = Math.min(currentPage, totalPages);
  const startIndex = (page - 1) * PAGE_SIZE;
  const pageItems = filteredItems.slice(startIndex, startIndex + PAGE_SIZE);

  const openAddModal = () => {
    setFormMode("add");
    setSelectedItem(null);
    setForm(emptyForm);
    setFormError("");
  };

  const openEditModal = (item) => {
    setFormMode("edit");
    setSelectedItem(item);
    setForm({
      groupName: item.groupName || "",
      function: item.function || "",
    });
    setFormError("");
  };

  const closeFormModal = () => {
    if (!submitting) setFormMode(null);
  };

  const openDeleteModal = (item) => {
    setDeleteTarget(item);
    setDeleteError("");
  };

  const closeDeleteModal = () => {
    if (!submitting) setDeleteTarget(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const groupName = form.groupName.trim();
    const func = form.function.trim();
    if (!groupName) {
      setFormError("Vui lòng nhập tên nhóm cơ.");
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      const payload = { groupName, function: func || null };
      if (formMode === "edit" && selectedItem) {
        await requestJson(`/musclegroups/${selectedItem.groupId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await requestJson("/musclegroups", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      await loadMuscleGroups();
      setFormMode(null);
      showNotice(
        formMode === "edit"
          ? "Cập nhật nhóm cơ thành công."
          : "Thêm nhóm cơ mới thành công.",
      );
    } catch (err) {
      setFormError(err.message || "Không thể lưu nhóm cơ.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || submitting) return;
    setSubmitting(true);
    setDeleteError("");
    try {
      await requestJson(`/musclegroups/${deleteTarget.groupId}`, {
        method: "DELETE",
      });
      await loadMuscleGroups();
      setDeleteTarget(null);
      showNotice("Xóa nhóm cơ thành công.");
    } catch (err) {
      setDeleteError(err.message || "Không thể xóa nhóm cơ.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-page muscle-groups-page">
      <AdminPageHeader
        eyebrow="Danh mục tập luyện"
        title="Quản lý nhóm cơ"
        description="Thêm, chỉnh sửa, tìm kiếm và quản lý các nhóm cơ cùng chức năng vận động trong hệ thống."
        actions={
          <button
            type="button"
            className="admin-button admin-button--primary"
            onClick={openAddModal}
          >
            <AdminIcon name="plus" /> Thêm nhóm cơ
          </button>
        }
      />

      <div className="admin-filter-bar">
        <AdminSearchInput
          value={searchTerm}
          onChange={(event) => {
            setSearchTerm(event.target.value);
            setCurrentPage(1);
          }}
          placeholder="Tìm theo tên nhóm cơ, chức năng, ID..."
        />
        <button
          type="button"
          className="admin-button admin-button--icon"
          aria-label="Làm mới"
          onClick={() => {
            setSearchTerm("");
            setCurrentPage(1);
            loadMuscleGroups();
          }}
        >
          <AdminIcon name="refresh" />
        </button>
      </div>

      <div className="admin-card admin-table-wrap">
        <table className="admin-table catalog-table">
          <thead>
            <tr>
              <th>STT</th>
              <th>ID</th>
              <th>TÊN NHÓM CƠ</th>
              <th>CHỨC NĂNG VẬN ĐỘNG</th>
              <th>THAO TÁC</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className="admin-empty">
                  Đang tải danh sách nhóm cơ...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan="5" className="admin-empty">
                  {error}
                </td>
              </tr>
            ) : pageItems.length === 0 ? (
              <tr>
                <td colSpan="5" className="admin-empty">
                  Không tìm thấy nhóm cơ phù hợp.
                </td>
              </tr>
            ) : (
              pageItems.map((item, index) => (
                <tr key={item.groupId}>
                  <td>{startIndex + index + 1}</td>
                  <td>
                    <span className="admin-code-pill">#{item.groupId}</span>
                  </td>
                  <td>
                    <strong>{item.groupName}</strong>
                  </td>
                  <td>{item.function || "—"}</td>
                  <td>
                    <div className="admin-table-actions">
                      <button
                        type="button"
                        className="admin-button admin-button--icon"
                        aria-label={`Sửa ${item.groupName}`}
                        onClick={() => openEditModal(item)}
                      >
                        <AdminIcon name="edit" />
                      </button>
                      <button
                        type="button"
                        className="admin-button admin-button--icon admin-button--danger"
                        aria-label={`Xóa ${item.groupName}`}
                        onClick={() => openDeleteModal(item)}
                      >
                        <AdminIcon name="trash" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!loading && !error && filteredItems.length > 0 && (
        <div className="pagination-row">
          <span>
            Hiển thị {startIndex + 1}-
            {Math.min(startIndex + PAGE_SIZE, filteredItems.length)} trên{" "}
            {filteredItems.length} nhóm cơ
          </span>
          <AdminPagination
            page={page}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      {notice && <div className="exercise-notice">{notice}</div>}

      {formMode && (
        <div className="admin-modal-backdrop" onMouseDown={closeFormModal}>
          <form
            className="admin-modal"
            onSubmit={handleSubmit}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h2>
                {formMode === "edit" ? "Chỉnh sửa nhóm cơ" : "Thêm nhóm cơ mới"}
              </h2>
              <button
                type="button"
                className="admin-button admin-button--icon"
                aria-label="Đóng"
                onClick={closeFormModal}
              >
                <AdminIcon name="close" />
              </button>
            </div>

            {formError && <p className="admin-form-error">{formError}</p>}

            <label className="admin-form-field">
              Tên nhóm cơ *
              <input
                type="text"
                maxLength={100}
                placeholder="Ví dụ: Ngực (Chest)"
                value={form.groupName}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, groupName: event.target.value }))
                }
                autoFocus
                required
              />
            </label>

            <label className="admin-form-field">
              Chức năng vận động
              <textarea
                rows={3}
                maxLength={255}
                placeholder="Ví dụ: Đẩy ngang, khép vai, ổn định khớp vai..."
                value={form.function}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, function: event.target.value }))
                }
              />
            </label>

            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-button admin-button--secondary"
                onClick={closeFormModal}
                disabled={submitting}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="admin-button admin-button--primary"
                disabled={submitting}
              >
                {submitting ? "Đang lưu..." : "Lưu nhóm cơ"}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="admin-modal-backdrop" onMouseDown={closeDeleteModal}>
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h2>Xác nhận xóa nhóm cơ</h2>
              <button
                type="button"
                className="admin-button admin-button--icon"
                aria-label="Đóng"
                onClick={closeDeleteModal}
              >
                <AdminIcon name="close" />
              </button>
            </div>
            {deleteError && <p className="admin-form-error">{deleteError}</p>}
            <p className="admin-confirm-message">
              Bạn có chắc chắn muốn xóa nhóm cơ{" "}
              <strong>{deleteTarget.groupName}</strong>?
            </p>
            <p className="admin-confirm-message">
              Hành động này không thể hoàn tác.
            </p>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-button admin-button--secondary"
                onClick={closeDeleteModal}
                disabled={submitting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="admin-button admin-button--danger"
                onClick={handleConfirmDelete}
                disabled={submitting}
              >
                {submitting ? "Đang xóa..." : "Xóa nhóm cơ"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MuscleGroupsPage;
