const Equipment = require('../models/equipment.model');

const EquipmentController = {

  getAll: (req, res) => {
    const keyword = req.query.q || req.query.search || '';
    Equipment.getAll(keyword, (err, result) => {
      if (err) {
        return res.status(500).json({
          message: 'Lỗi khi lấy dữ liệu',
          error: err
        });
      }
      res.json(result);
    });
  },

  getById: (req, res) => {
    const id = req.params.equipmentId;

    Equipment.getById(id, (err, result) => {
      if (err) {
        return res.status(500).json({
          message: 'Lỗi khi lấy dữ liệu',
          error: err
        });
      }

      if (!result || result.length === 0) {
        return res.status(404).json({
          message: 'Không tìm thấy thiết bị'
        });
      }

      res.json(result[0]);
    });
  },

  create: (req, res) => {
    const equipmentName = String(req.body?.equipmentName || '').trim();
    if (!equipmentName) {
      return res.status(400).json({
        message: 'Tên thiết bị không được để trống.'
      });
    }

    Equipment.insert({ equipmentName }, (err, result) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({
            message: 'Tên thiết bị đã tồn tại.'
          });
        }
        return res.status(500).json({
          message: 'Thêm thiết bị thất bại',
          error: err
        });
      }

      res.status(201).json({
        message: 'Thêm thiết bị thành công',
        data: result
      });
    });
  },

  update: (req, res) => {
    const id = req.params.equipmentId;
    const equipmentName = String(req.body?.equipmentName || '').trim();
    if (!equipmentName) {
      return res.status(400).json({
        message: 'Tên thiết bị không được để trống.'
      });
    }

    Equipment.update({ equipmentName }, id, (err, result) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({
            message: 'Tên thiết bị đã tồn tại.'
          });
        }
        return res.status(500).json({
          message: 'Cập nhật thiết bị thất bại',
          error: err
        });
      }

      if (!result || result.affectedRows === 0) {
        return res.status(404).json({
          message: 'Không tìm thấy thiết bị để cập nhật.'
        });
      }

      res.json({
        message: 'Cập nhật thiết bị thành công',
        data: result
      });
    });
  },

  delete: (req, res) => {
    const id = req.params.equipmentId;

    Equipment.delete(id, (err, result) => {
      if (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451) {
          return res.status(409).json({
            message: 'Không thể xóa thiết bị đang được sử dụng trong bài tập.'
          });
        }
        return res.status(500).json({
          message: 'Xóa thiết bị thất bại',
          error: err
        });
      }

      if (!result || result.affectedRows === 0) {
        return res.status(404).json({
          message: 'Không tìm thấy thiết bị để xóa.'
        });
      }

      res.json({
        message: 'Xóa thiết bị thành công',
        data: result
      });
    });
  }

};

module.exports = EquipmentController;
