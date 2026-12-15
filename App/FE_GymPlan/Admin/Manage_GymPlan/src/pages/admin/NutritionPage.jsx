import { useEffect, useMemo, useState } from "react";
import {
  AdminFilterSelect,
  AdminIcon,
  AdminSearchInput,
} from "../../components/admin/AdminControls";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import AdminPagination from "../../components/admin/AdminPagination";
import { requestJson } from "../../utils/api";

const PAGE_SIZE = 8;

const CATEGORY_OPTIONS = [
  { value: "PROTEIN", label: "Đạm (PROTEIN)" },
  { value: "CARB", label: "Tinh bột (CARB)" },
  { value: "FAT", label: "Chất béo (FAT)" },
  { value: "VEG", label: "Rau củ (VEG)" },
  { value: "FRUIT", label: "Trái cây (FRUIT)" },
  { value: "DAIRY", label: "Sữa & Chế phẩm (DAIRY)" },
  { value: "BEVERAGE", label: "Đồ uống (BEVERAGE)" },
  { value: "OTHER", label: "Khác (OTHER)" },
];

const emptyForm = {
  code: "",
  nameVi: "",
  nameEn: "",
  category: "PROTEIN",
  kcalPerGram: "1.0",
  proteinPerGram: "0.2",
  carbPerGram: "0",
  fatPerGram: "0",
  servingSizeGrams: "100",
  isAiSupported: true,
};

const formatPer100g = (perGramValue) => {
  const num = Number(perGramValue);
  if (!Number.isFinite(num)) return "0";
  return Number((num * 100).toFixed(1));
};

const formatForServing = (perGramValue, servingGrams) => {
  const num = Number(perGramValue);
  const serving = Number(servingGrams);
  if (!Number.isFinite(num) || !Number.isFinite(serving)) return "0";
  return Number((num * serving).toFixed(1));
};

const slugifyCode = (text) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);

function NutritionPage() {
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [aiFilter, setAiFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  const [formMode, setFormMode] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const loadIngredients = async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await requestJson("/api/nutrition/ingredients");
      const list = Array.isArray(payload) ? payload : payload?.data;
      setIngredients(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Không thể tải danh mục thành phần dinh dưỡng.");
      setIngredients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const initLoad = async () => {
      try {
        const payload = await requestJson("/api/nutrition/ingredients");
        const list = Array.isArray(payload) ? payload : payload?.data;
        if (active) {
          setIngredients(Array.isArray(list) ? list : []);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Không thể tải danh mục thành phần dinh dưỡng.");
          setIngredients([]);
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
    return ingredients.filter((item) => {
      const matchesQuery =
        !query ||
        [item.ingredientId, item.code, item.nameVi, item.nameEn, item.category]
          .filter((value) => value !== null && value !== undefined)
          .join(" ")
          .toLowerCase()
          .includes(query);
      const matchesCategory =
        categoryFilter === "ALL" || item.category === categoryFilter;
      const isAi = Boolean(item.isAiSupported);
      const matchesAi =
        aiFilter === "ALL" ||
        (aiFilter === "YES" && isAi) ||
        (aiFilter === "NO" && !isAi);
      return matchesQuery && matchesCategory && matchesAi;
    });
  }, [ingredients, searchTerm, categoryFilter, aiFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const page = Math.min(currentPage, totalPages);
  const startIndex = (page - 1) * PAGE_SIZE;
  const pageItems = filteredItems.slice(startIndex, startIndex + PAGE_SIZE);

  const openAddModal = () => {
    setFormMode("add");
    setSelectedItem(null);
    setForm(emptyForm);
    setCodeManuallyEdited(false);
    setFormError("");
  };

  const openEditModal = (item) => {
    setFormMode("edit");
    setSelectedItem(item);
    setForm({
      code: item.code || "",
      nameVi: item.nameVi || "",
      nameEn: item.nameEn || "",
      category: item.category || "OTHER",
      kcalPerGram: String(item.kcalPerGram ?? 0),
      proteinPerGram: String(item.proteinPerGram ?? 0),
      carbPerGram: String(item.carbPerGram ?? 0),
      fatPerGram: String(item.fatPerGram ?? 0),
      servingSizeGrams: String(item.servingSizeGrams ?? 100),
      isAiSupported: Boolean(item.isAiSupported),
    });
    setCodeManuallyEdited(true);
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

  const handleNameViChange = (event) => {
    const nextNameVi = event.target.value;
    setForm((prev) => ({
      ...prev,
      nameVi: nextNameVi,
      code:
        formMode === "add" && !codeManuallyEdited && !prev.nameEn
          ? slugifyCode(nextNameVi)
          : prev.code,
    }));
  };

  const handleNameEnChange = (event) => {
    const nextNameEn = event.target.value;
    setForm((prev) => ({
      ...prev,
      nameEn: nextNameEn,
      code:
        formMode === "add" && !codeManuallyEdited
          ? slugifyCode(nextNameEn || prev.nameVi)
          : prev.code,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const code = form.code.trim();
    const nameVi = form.nameVi.trim();
    const nameEn = form.nameEn.trim();
    const kcalPerGram = Number(form.kcalPerGram);
    const proteinPerGram = Number(form.proteinPerGram);
    const carbPerGram = Number(form.carbPerGram);
    const fatPerGram = Number(form.fatPerGram);
    const servingSizeGrams = Number(form.servingSizeGrams);

    if (!code || !/^[a-zA-Z0-9_-]{1,50}$/.test(code)) {
      setFormError(
        "Mã code chỉ gồm chữ cái, số, dấu gạch dưới (_) hoặc gạch ngang (-), tối đa 50 ký tự.",
      );
      return;
    }
    if (!nameVi) {
      setFormError("Tên tiếng Việt không được để trống.");
      return;
    }
    if (
      [kcalPerGram, proteinPerGram, carbPerGram, fatPerGram].some(
        (val) => !Number.isFinite(val) || val < 0 || val > 99.9999,
      )
    ) {
      setFormError("Các chỉ số dinh dưỡng trên 1g phải nằm trong khoảng 0 - 99.9999.");
      return;
    }
    if (
      !Number.isFinite(servingSizeGrams) ||
      servingSizeGrams <= 0 ||
      servingSizeGrams > 9999.99
    ) {
      setFormError("Khẩu phần gợi ý phải lớn hơn 0 và tối đa 9999.99g.");
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      const payload = {
        code,
        nameVi,
        nameEn: nameEn || null,
        category: form.category,
        kcalPerGram,
        proteinPerGram,
        carbPerGram,
        fatPerGram,
        servingSizeGrams,
        isAiSupported: Boolean(form.isAiSupported),
      };

      if (formMode === "edit" && selectedItem) {
        await requestJson(
          `/api/nutrition/ingredients/${selectedItem.ingredientId}`,
          {
            method: "PUT",
            body: JSON.stringify(payload),
          },
        );
      } else {
        await requestJson("/api/nutrition/ingredients", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      await loadIngredients();
      setFormMode(null);
      showNotice(
        formMode === "edit"
          ? "Cập nhật thành phần dinh dưỡng thành công."
          : "Thêm thành phần dinh dưỡng thành công.",
      );
    } catch (err) {
      setFormError(err.message || "Không thể lưu thành phần dinh dưỡng.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || submitting) return;
    setSubmitting(true);
    setDeleteError("");
    try {
      await requestJson(
        `/api/nutrition/ingredients/${deleteTarget.ingredientId}`,
        { method: "DELETE" },
      );
      await loadIngredients();
      setDeleteTarget(null);
      showNotice("Xóa thành phần dinh dưỡng thành công.");
    } catch (err) {
      setDeleteError(err.message || "Không thể xóa thành phần dinh dưỡng.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetFilters = () => {
    setSearchTerm("");
    setCategoryFilter("ALL");
    setAiFilter("ALL");
    setCurrentPage(1);
    loadIngredients();
  };

  return (
    <div className="admin-page nutrition-page">
      <AdminPageHeader
        eyebrow="Dinh dưỡng & AI"
        title="Quản lý thành phần dinh dưỡng"
        description="Quản lý danh mục thực phẩm, giá trị năng lượng (Kcal), Macros (Protein, Carb, Fat) và cấu hình nhận diện AI."
        actions={
          <button
            type="button"
            className="admin-button admin-button--primary"
            onClick={openAddModal}
          >
            <AdminIcon name="plus" /> Thêm thành phần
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
          placeholder="Tìm tên tiếng Việt, tiếng Anh, mã code..."
        />
        <AdminFilterSelect
          label="Nhóm"
          value={categoryFilter}
          onChange={(event) => {
            setCategoryFilter(event.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="ALL">Tất cả</option>
          {CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </AdminFilterSelect>
        <AdminFilterSelect
          label="AI nhận diện"
          value={aiFilter}
          onChange={(event) => {
            setAiFilter(event.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="ALL">Tất cả</option>
          <option value="YES">Có hỗ trợ AI</option>
          <option value="NO">Không hỗ trợ AI</option>
        </AdminFilterSelect>
        <button
          type="button"
          className="admin-button admin-button--icon"
          aria-label="Làm mới"
          onClick={resetFilters}
        >
          <AdminIcon name="refresh" />
        </button>
      </div>

      <div className="admin-card admin-table-wrap">
        <table className="admin-table nutrition-table">
          <thead>
            <tr>
              <th>STT</th>
              <th>MÃ CODE</th>
              <th>TÊN THÀNH PHẦN</th>
              <th>NHÓM</th>
              <th>NĂNG LƯỢNG / 100G</th>
              <th>MACROS / 100G</th>
              <th>KHẨU PHẦN</th>
              <th>AI</th>
              <th>THAO TÁC</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="9" className="admin-empty">
                  Đang tải danh mục thành phần dinh dưỡng...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan="9" className="admin-empty">
                  {error}
                </td>
              </tr>
            ) : pageItems.length === 0 ? (
              <tr>
                <td colSpan="9" className="admin-empty">
                  Không tìm thấy thành phần dinh dưỡng phù hợp.
                </td>
              </tr>
            ) : (
              pageItems.map((item, index) => (
                <tr key={item.ingredientId}>
                  <td>{startIndex + index + 1}</td>
                  <td>
                    <span className="admin-code-pill">{item.code}</span>
                  </td>
                  <td>
                    <strong>{item.nameVi}</strong>
                    {item.nameEn && (
                      <span className="nutrition-name-sub">{item.nameEn}</span>
                    )}
                  </td>
                  <td>
                    <span className="admin-badge">{item.category}</span>
                  </td>
                  <td>
                    <strong>{formatPer100g(item.kcalPerGram)} kcal</strong>
                    <span className="nutrition-name-sub">
                      {Number(item.kcalPerGram).toFixed(2)} kcal/g
                    </span>
                  </td>
                  <td>
                    <div className="nutrition-macro-pills">
                      <span className="nutrition-macro-pill protein">
                        P: {formatPer100g(item.proteinPerGram)}g
                      </span>
                      <span className="nutrition-macro-pill carb">
                        C: {formatPer100g(item.carbPerGram)}g
                      </span>
                      <span className="nutrition-macro-pill fat">
                        F: {formatPer100g(item.fatPerGram)}g
                      </span>
                    </div>
                  </td>
                  <td>{Number(item.servingSizeGrams || 100)}g</td>
                  <td>
                    <span
                      className={`admin-badge ${
                        item.isAiSupported ? "admin-badge--success" : ""
                      }`}
                    >
                      {item.isAiSupported ? "Bật" : "Tắt"}
                    </span>
                  </td>
                  <td>
                    <div className="admin-table-actions">
                      <button
                        type="button"
                        className="admin-button admin-button--icon"
                        aria-label={`Sửa ${item.nameVi}`}
                        onClick={() => openEditModal(item)}
                      >
                        <AdminIcon name="edit" />
                      </button>
                      <button
                        type="button"
                        className="admin-button admin-button--icon admin-button--danger"
                        aria-label={`Xóa ${item.nameVi}`}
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
            {filteredItems.length} thành phần dinh dưỡng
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
            className="admin-modal admin-modal--wide"
            onSubmit={handleSubmit}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h2>
                {formMode === "edit"
                  ? "Chỉnh sửa thành phần dinh dưỡng"
                  : "Thêm thành phần dinh dưỡng"}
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

            <div className="admin-form-grid">
              <label className="admin-form-field">
                Tên tiếng Việt *
                <input
                  type="text"
                  maxLength={150}
                  placeholder="Ví dụ: Ức gà phi lê luộc"
                  value={form.nameVi}
                  onChange={handleNameViChange}
                  autoFocus
                  required
                />
              </label>

              <label className="admin-form-field">
                Tên tiếng Anh
                <input
                  type="text"
                  maxLength={150}
                  placeholder="Ví dụ: Chicken Breast (cooked)"
                  value={form.nameEn}
                  onChange={handleNameEnChange}
                />
              </label>

              <label className="admin-form-field">
                Mã định danh (Code) *
                <input
                  type="text"
                  maxLength={50}
                  placeholder="Ví dụ: chicken_breast"
                  value={form.code}
                  onChange={(event) => {
                    setCodeManuallyEdited(true);
                    setForm((prev) => ({ ...prev, code: event.target.value }));
                  }}
                  required
                />
              </label>

              <label className="admin-form-field">
                Nhóm thực phẩm *
                <select
                  value={form.category}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, category: event.target.value }))
                  }
                >
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="admin-form-field">
                Kcal / 1 gram *{" "}
                <span className="nutrition-field-hint">
                  (≈ {formatPer100g(form.kcalPerGram)} kcal / 100g)
                </span>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  max="99.9999"
                  value={form.kcalPerGram}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      kcalPerGram: event.target.value,
                    }))
                  }
                  required
                />
              </label>

              <label className="admin-form-field">
                Protein (g) / 1 gram *{" "}
                <span className="nutrition-field-hint">
                  (≈ {formatPer100g(form.proteinPerGram)}g / 100g)
                </span>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  max="99.9999"
                  value={form.proteinPerGram}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      proteinPerGram: event.target.value,
                    }))
                  }
                  required
                />
              </label>

              <label className="admin-form-field">
                Carb (g) / 1 gram *{" "}
                <span className="nutrition-field-hint">
                  (≈ {formatPer100g(form.carbPerGram)}g / 100g)
                </span>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  max="99.9999"
                  value={form.carbPerGram}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      carbPerGram: event.target.value,
                    }))
                  }
                  required
                />
              </label>

              <label className="admin-form-field">
                Fat (g) / 1 gram *{" "}
                <span className="nutrition-field-hint">
                  (≈ {formatPer100g(form.fatPerGram)}g / 100g)
                </span>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  max="99.9999"
                  value={form.fatPerGram}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      fatPerGram: event.target.value,
                    }))
                  }
                  required
                />
              </label>

              <label className="admin-form-field">
                Khẩu phần mặc định (gram) *
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="9999.99"
                  value={form.servingSizeGrams}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      servingSizeGrams: event.target.value,
                    }))
                  }
                  required
                />
              </label>
            </div>

            <label className="nutrition-checkbox-field" style={{ marginTop: 16 }}>
              <input
                type="checkbox"
                checked={form.isAiSupported}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    isAiSupported: event.target.checked,
                  }))
                }
              />
              <div>
                <span>Hỗ trợ nhận diện qua AI Camera</span>
                <small>
                  Cho phép mô hình AI phân tích món ăn đối chiếu với thành phần này
                </small>
              </div>
            </label>

            <div className="nutrition-preview-box">
              <div className="nutrition-preview-title">
                Quy đổi 1 khẩu phần ({Number(form.servingSizeGrams) || 0}g)
              </div>
              <div className="nutrition-preview-stats">
                <strong>
                  {formatForServing(form.kcalPerGram, form.servingSizeGrams)} kcal
                </strong>
                <span>
                  Protein:{" "}
                  <strong>
                    {formatForServing(form.proteinPerGram, form.servingSizeGrams)}g
                  </strong>
                </span>
                <span>
                  Carb:{" "}
                  <strong>
                    {formatForServing(form.carbPerGram, form.servingSizeGrams)}g
                  </strong>
                </span>
                <span>
                  Fat:{" "}
                  <strong>
                    {formatForServing(form.fatPerGram, form.servingSizeGrams)}g
                  </strong>
                </span>
              </div>
            </div>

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
                {submitting ? "Đang lưu..." : "Lưu thành phần"}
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
              <h2>Xác nhận xóa thành phần dinh dưỡng</h2>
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
              Bạn có chắc chắn muốn xóa thành phần{" "}
              <strong>{deleteTarget.nameVi}</strong> ({deleteTarget.code})?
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
                {submitting ? "Đang xóa..." : "Xóa thành phần"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NutritionPage;
