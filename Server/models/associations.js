import Employee from "./employee.model.js";
import Admin from "./Admin.model.js";
import EmployeeProfile from "./EmployeeProfile.model.js";

import TimeLog from "./timelog.model.js";
import DailySummary from "./dailySummary.model.js";
import WeeklySummary from "./weeklySummary.model.js";
import MonthlySummary from "./monthlySummary.model.js";
import EmployeeLeave from "./EmployeeLeave.model.js";
import HelpRequest from "./HelpRequest.model.js";
import HelpRequestReply from "./HelpRequestReply.model.js";

import Device from "./Device.model.js";
import EmployeeDeviceBinding from "./EmployeeDeviceBinding.model.js";
import DeviceLoginLog from "./DeviceLoginLog.model.js";

import SubscriptionPlan from "./SubscriptionPlan.model.js";
import BillingPayment from "./BillingPayment.model.js";
import CompanySubscription from "./CompanySubscription.model.js";

export default function applyAssociations() {
  // Employee 1–1 EmployeeProfile
  Employee.hasOne(EmployeeProfile, {
    foreignKey: "employee_id",
    onDelete: "CASCADE",
  });

  EmployeeProfile.belongsTo(Employee, {
    foreignKey: "employee_id",
  });

  // Employee 1–Many TimeLogs
  Employee.hasMany(TimeLog, { foreignKey: "employee_id" });
  TimeLog.belongsTo(Employee, { foreignKey: "employee_id" });

  // Summaries
  Employee.hasMany(DailySummary, { foreignKey: "employee_id" });
  DailySummary.belongsTo(Employee, { foreignKey: "employee_id" });

  Employee.hasMany(WeeklySummary, { foreignKey: "employee_id" });
  WeeklySummary.belongsTo(Employee, { foreignKey: "employee_id" });

  Employee.hasMany(MonthlySummary, { foreignKey: "employee_id" });
  MonthlySummary.belongsTo(Employee, { foreignKey: "employee_id" });

  Employee.hasMany(EmployeeLeave, { foreignKey: "employee_id" });
  EmployeeLeave.belongsTo(Employee, { foreignKey: "employee_id" });

  Employee.hasMany(HelpRequest, { foreignKey: "employee_id" });
  HelpRequest.belongsTo(Employee, { foreignKey: "employee_id" });
  HelpRequest.belongsTo(Employee, { foreignKey: "employee_id" });

  HelpRequest.hasMany(HelpRequestReply, { foreignKey: "request_id", onDelete: "CASCADE" });
  HelpRequestReply.belongsTo(HelpRequest, { foreignKey: "request_id" });

  // Device Security
  Employee.hasOne(EmployeeDeviceBinding, { foreignKey: "employee_id" });
  EmployeeDeviceBinding.belongsTo(Employee, { foreignKey: "employee_id" });

  Admin.hasOne(EmployeeDeviceBinding, { foreignKey: "admin_id" });
  EmployeeDeviceBinding.belongsTo(Admin, { foreignKey: "admin_id" });

  Device.hasOne(EmployeeDeviceBinding, { foreignKey: "device_id" });
  EmployeeDeviceBinding.belongsTo(Device, { foreignKey: "device_id" });

  Employee.hasMany(DeviceLoginLog, { foreignKey: "employee_id" });
  DeviceLoginLog.belongsTo(Employee, { foreignKey: "employee_id" });

  Device.hasMany(DeviceLoginLog, { foreignKey: "device_id" });
  DeviceLoginLog.belongsTo(Device, { foreignKey: "device_id" });

  // Billing Associations
  CompanySubscription.belongsTo(SubscriptionPlan, { foreignKey: "current_plan_id", as: "plan" });
  SubscriptionPlan.hasMany(CompanySubscription, { foreignKey: "current_plan_id" });

  BillingPayment.belongsTo(SubscriptionPlan, { foreignKey: "subscription_plan_id", as: "plan" });
  SubscriptionPlan.hasMany(BillingPayment, { foreignKey: "subscription_plan_id" });

  CompanySubscription.belongsTo(BillingPayment, { foreignKey: "last_payment_id", as: "lastPayment" });
}
