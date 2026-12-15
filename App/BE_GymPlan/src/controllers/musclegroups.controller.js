const Musclegroups = require('../models/musclegroups.model');

const MusclegroupsController = {

  getAll: (req, res) => {
    const keyword = req.query.q || req.query.search || '';
    Musclegroups.getAll(keyword, (err, result) => {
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
    const id = req.params.groupId;

    Musclegroups.getById(id, (err, result) => {
      if (err) {
        return res.status(500).json({
          message: 'Lỗi khi lấy dữ liệu',
          error: err
        });
      }

      if (!result || result.length === 0) {
        return res.status(404).json({
          message: 'Không tìm thấy nhóm cơ'
        });
      }

      res.json(result[0]);
    });
  },

  create: (req, res) => {
    const groupName = String(req.body?.groupName || '').trim();
    const func = req.body?.function != null ? String(req.body.function).trim() : null;

    if (!groupName) {
      return res.status(400).json({
        message: 'Tên nhóm cơ không được để trống.'
      });
    }

    Musclegroups.insert({ groupName, function: func || null }, (err, result) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({
            message: 'Tên nhóm cơ đã tồn tại.'
          });
        }
        return res.status(500).json({
          message: 'Thêm nhóm cơ thất bại',
          error: err
        });
      }

      res.status(201).json({
        message: 'Thêm nhóm cơ thành công',
        data: result
      });
    });
  },

  update: (req, res) => {
    const id = req.params.groupId;
    const groupName = String(req.body?.groupName || '').trim();
    const func = req.body?.function != null ? String(req.body.function).trim() : null;

    if (!groupName) {
      return res.status(400).json({
        message: 'Tên nhóm cơ không được để trống.'
      });
    }

    Musclegroups.update({ groupName, function: func || null }, id, (err, result) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({
            message: 'Tên nhóm cơ đã tồn tại.'
          });
        }
        return res.status(500).json({
          message: 'Cập nhật nhóm cơ thất bại',
          error: err
        });
      }

      if (!result || result.affectedRows === 0) {
        return res.status(404).json({
          message: 'Không tìm thấy nhóm cơ để cập nhật.'
        });
      }

      res.json({
        message: 'Cập nhật nhóm cơ thành công',
        data: result
      });
    });
  },

  delete: (req, res) => {
    const id = req.params.groupId;

    Musclegroups.delete(id, (err, result) => {
      if (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451) {
          return res.status(409).json({
            message: 'Không thể xóa nhóm cơ đang được sử dụng trong bài tập.'
          });
        }
        return res.status(500).json({
          message: 'Xóa nhóm cơ thất bại',
          error: err
        });
      }

      if (!result || result.affectedRows === 0) {
        return res.status(404).json({
          message: 'Không tìm thấy nhóm cơ để xóa.'
        });
      }

      res.json({
        message: 'Xóa nhóm cơ thành công',
        data: result
      });
    });
  }

};

module.exports = MusclegroupsController;
