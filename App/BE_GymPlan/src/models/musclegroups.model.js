const db = require("../common/db");

const Musclegroups = (musclegroups) => {
  this.groupId = musclegroups.groupId;
  this.groupName = musclegroups.groupName;
  this.function = musclegroups.function;
};

Musclegroups.getById = (groupId, callback) => {
  const sqlString = "SELECT * FROM `musclegroups` WHERE `groupId` = ?";
  db.query(sqlString, [groupId], (err, result) => {
    if (err) {
      return callback(err);
    }
    callback(null, result);
  });
};

Musclegroups.getAll = (keywordOrCallback, maybeCallback) => {
  const callback =
    typeof keywordOrCallback === "function" ? keywordOrCallback : maybeCallback;
  const keyword =
    typeof keywordOrCallback === "string" ? keywordOrCallback.trim() : "";

  let sqlString = "SELECT * FROM `musclegroups`";
  const params = [];
  if (keyword) {
    sqlString += " WHERE `groupName` LIKE ? OR `function` LIKE ?";
    const pattern = `%${keyword}%`;
    params.push(pattern, pattern);
  }
  sqlString += " ORDER BY `groupId` ASC";

  db.query(sqlString, params, (err, result) => {
    if (err) {
      return callback(err);
    }
    callback(null, result);
  });
};

Musclegroups.insert = (musclegroups, callback) => {
  const payload = {
    groupName: musclegroups.groupName,
    function: musclegroups.function ?? null,
  };
  const sqlString = "INSERT INTO `musclegroups` SET ?";
  db.query(sqlString, payload, (err, res) => {
    if (err) {
      return callback(err);
    }
    callback(null, { groupId: res.insertId, ...payload });
  });
};

Musclegroups.update = (musclegroups, groupId, callback) => {
  const payload = {
    groupName: musclegroups.groupName,
    function: musclegroups.function ?? null,
  };
  const sqlString = "UPDATE `musclegroups` SET ? WHERE `groupId` = ?";
  db.query(sqlString, [payload, groupId], (err, res) => {
    if (err) {
      return callback(err);
    }
    callback(null, {
      affectedRows: res.affectedRows,
      groupId: Number(groupId),
      ...payload,
    });
  });
};

Musclegroups.delete = (groupId, callback) => {
  db.query("DELETE FROM `musclegroups` WHERE `groupId` = ?", [groupId], (err, res) => {
    if (err) {
      return callback(err);
    }
    callback(null, {
      affectedRows: res.affectedRows,
      message: "Xóa musclegroups thành công",
    });
  });
};

module.exports = Musclegroups;
