const db = require("../common/db");

const Equipment = (equipment) => {
  this.equipmentId = equipment.equipmentId;
  this.equipmentName = equipment.equipmentName;
};

Equipment.getById = (equipmentId, callback) => {
  const sqlString = "SELECT * FROM `equipment` WHERE `equipmentId` = ?";
  db.query(sqlString, [equipmentId], (err, result) => {
    if (err) {
      return callback(err);
    }
    callback(null, result);
  });
};

Equipment.getAll = (keywordOrCallback, maybeCallback) => {
  const callback =
    typeof keywordOrCallback === "function" ? keywordOrCallback : maybeCallback;
  const keyword =
    typeof keywordOrCallback === "string" ? keywordOrCallback.trim() : "";

  let sqlString = "SELECT * FROM `equipment`";
  const params = [];
  if (keyword) {
    sqlString += " WHERE `equipmentName` LIKE ?";
    params.push(`%${keyword}%`);
  }
  sqlString += " ORDER BY `equipmentId` ASC";

  db.query(sqlString, params, (err, result) => {
    if (err) {
      return callback(err);
    }
    callback(null, result);
  });
};

Equipment.insert = (equipment, callback) => {
  const payload = {
    equipmentName: equipment.equipmentName,
  };
  const sqlString = "INSERT INTO `equipment` SET ?";
  db.query(sqlString, payload, (err, res) => {
    if (err) {
      return callback(err);
    }
    callback(null, { equipmentId: res.insertId, ...payload });
  });
};

Equipment.update = (equipment, equipmentId, callback) => {
  const payload = {
    equipmentName: equipment.equipmentName,
  };
  const sqlString = "UPDATE `equipment` SET ? WHERE `equipmentId` = ?";
  db.query(sqlString, [payload, equipmentId], (err, res) => {
    if (err) {
      return callback(err);
    }
    callback(null, {
      affectedRows: res.affectedRows,
      equipmentId: Number(equipmentId),
      ...payload,
    });
  });
};

Equipment.delete = (equipmentId, callback) => {
  db.query("DELETE FROM `equipment` WHERE `equipmentId` = ?", [equipmentId], (err, res) => {
    if (err) {
      return callback(err);
    }
    callback(null, {
      affectedRows: res.affectedRows,
      message: "Xóa equipment thành công",
    });
  });
};

module.exports = Equipment;
