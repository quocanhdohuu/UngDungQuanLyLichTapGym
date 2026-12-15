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
  equipmentName: "",
};

function EquipmentPage() {
  const [equipmentList, setEquipmentList] = useState([]);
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

  const loadEquipment = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await requestJson("/equipment");
      setEquipmentList(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Không thể tải danh sách thiết bị.");
      setEquipmentList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const initLoad = async () => {
      try {
        const data = await requestJson("/equipment");
        if (active) {
          setEquipmentList(Array.isArray(data) ? data : []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Không thể tải danh sách thiết bị.");
          setEquipmentList([]);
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
    if (!query) return equipmentList;
    return equipmentList.filter((item) =>
      [item.equipmentId, item.equipmentName]
        .filter((value) => value !== null && value !== undefined)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [equipmentList, searchTerm]);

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
      equipmentName: item.equipmentName || "",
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

    const equipmentName = form.equipmentName.trim();
    if (!equipmentName) {
      setFormError("Vui lòng nhập tên thiết bị.");
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      const payload = { equipmentName };
      if (formMode === "edit" && selectedItem) {
        await requestJson(`/equipment/${selectedItem.equipmentId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await requestJson("/equipment", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      await loadEquipment();
      setFormMode(null);
      showNotice(
        formMode === "edit"
          ? "Cập nhật thiết bị thành công."
          : "Thêm thiết bị mới thành công.",
      );
    } catch (err) {
      setFormError(err.message || "Không thể lưu thiết bị.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || submitting) return;
    setSubmitting(true);
    setDeleteError("");
    try {
      await requestJson(`/equipment/${deleteTarget.equipmentId}`, {
        method: "DELETE",
      });
      await loadEquipment();
      setDeleteTarget(null);
      showNotice("Xóa thiết bị thành công.");
    } catch (err) {
      setDeleteError(err.message || "Không thể xóa thiết bị.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-page equipment-page">
      <AdminPageHeader
        eyebrow="Danh mục tập luyện"
        title="Quản lý thiết bị"
        description="Thêm, chỉnh sửa, tìm kiếm và quản lý các dụng cụ, máy tập gym trong hệ thống."
        actions={
          <button
            type="button"
            className="admin-button admin-button--primary"
            onClick={openAddModal}
          >
            <AdminIcon name="plus" /> Thêm thiết bị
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
          placeholder="Tìm theo tên thiết bị, ID..."
        />
        <button
          type="button"
          className="admin-button admin-button--icon"
          aria-label="Làm mới"
          onClick={() => {
            setSearchTerm("");
            setCurrentPage(1);
            loadEquipment();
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
              <th>TÊN THIẾT BỊ</th>
              <th>THAO TÁC</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="4" className="admin-empty">
                  Đang tải danh sách thiết bị...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan="4" className="admin-empty">
                  {error}
                </td>
              </tr>
            ) : pageItems.length === 0 ? (
              <tr>
                <td colSpan="4" className="admin-empty">
                  Không tìm thấy thiết bị phù hợp.
                </td>
              </tr>
            ) : (
              pageItems.map((item, index) => (
                <tr key={item.equipmentId}>
                  <td>{startIndex + index + 1}</td>
                  <td>
                    <span className="admin-code-pill">#{item.equipmentId}</span>
                  </td>
                  <td>
                    <strong>{item.equipmentName}</strong>
                  </td>
                  <td>
                    <div className="admin-table-actions">
                      <button
                        type="button"
                        className="admin-button admin-button--icon"
                        aria-label={`Sửa ${item.equipmentName}`}
                        onClick={() => openEditModal(item)}
                      >
                        <AdminIcon name="edit" />
                      </button>
                      <button
                        type="button"
                        className="admin-button admin-button--icon admin-button--danger"
                        aria-label={`Xóa ${item.equipmentName}`}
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
            {filteredItems.length} thiết bị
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
                {formMode === "edit" ? "Chỉnh sửa thiết bị" : "Thêm thiết bị mới"}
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
              Tên thiết bị *
              <input
                type="text"
                maxLength={100}
                placeholder="Ví dụ: Dumbbell, Barbell, Cable Machine..."
                value={form.equipmentName}
                onChange={(event) =>
                  setForm({ equipmentName: event.target.value })
                }
                autoFocus
                required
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
                {submitting ? "Đang lưu..." : "Lưu thiết bị"}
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
              <h2>Xác nhận xóa thiết bị</h2>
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
              Bạn có chắc chắn muốn xóa thiết bị{" "}
              <strong>{deleteTarget.equipmentName}</strong>?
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
                {submitting ? "Đang xóa..." : "Xóa thiết bị"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default EquipmentPage;
