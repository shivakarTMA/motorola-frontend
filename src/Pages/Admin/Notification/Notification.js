import React, { useEffect, useState } from "react";
import { MdModeEdit } from "react-icons/md";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import { FaEye } from "react-icons/fa";
import { IoIosNotifications } from "react-icons/io";
import { toast } from "react-toastify";
import { format } from "date-fns";
import Select from "react-select";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import Tooltip from "../../../Components/Common/Tooltip";
import IsLoadingHOC from "../../../Components/Common/IsLoadingHOC";
import DateRangePicker from "../../../Components/Common/DateRangePickerField";
import Pagination from "../../../Components/Common/Pagination";
import { authAxios } from "../../../Config/config";
import {
  customStyles,
  filterActiveItems,
  formatText,
  formatWithTimeDate,
} from "../../../Helper/helper";
import AddNewNotification from "./AddNewNotification";
import ViewNotification from "./ViewNotification";
import {
  formatNumber,
  getGroupText,
  getTribeText,
  openRate,
  statusClass,
} from "./notificationHelpers";

const statusType = [
  { label: "Scheduled", value: "SCHEDULED" },
  { label: "Sent", value: "SENT" },
  { label: "Failed", value: "FAILED" },
];

const Notification = (props) => {
  const { setLoading } = props;
  const [notifications, setNotifications] = useState([]);
  const [tribeGroupList, setTribeGroupList] = useState([]);

  const [addNew, setAddNew] = useState(false);
  const [editId, setEditId] = useState(null);
  const [viewId, setViewId] = useState(null);

  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [statusFilter, setStatusFilter] = useState(null);
  const [groupFilter, setGroupFilter] = useState(null);

  const [page, setPage] = useState(1);
  const [rowsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

//   const fetchNotifications = async (currentPage = page) => {
//     try {
//       setLoading(true);

//       const params = {
//         page: currentPage,
//         limit: rowsPerPage,
//       };

//       if (statusFilter) params.status = statusFilter;
//       if (groupFilter) params.circle_group_id = groupFilter;

//       if (startDate && endDate) {
//         params.date_from = format(startDate, "yyyy-MM-dd");
//         params.date_to = format(endDate, "yyyy-MM-dd");
//       }

//       const response = await authAxios().get("/notification", { params });
//       const resData = response?.data;

//       if (resData?.success) {
//         setNotifications(resData.data.items || []);
//         const paginationData = resData.data.pagination;
//         setPage(paginationData.page);
//         setTotalPages(paginationData.totalPages);
//         setTotalCount(paginationData.total);
//       } else {
//         toast.error(resData?.message);
//       }
//     } catch (error) {
//       toast.error(error?.response?.data?.message || "Something went wrong");
//     } finally {
//       setLoading(false);
//     }
//   };

  useEffect(() => {
    // fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, statusFilter, groupFilter]);

  const fetchTribeGroups = async () => {
    try {
      const response = await authAxios().get("/tribe-group");
      const resData = response?.data;
      if (resData?.success) {
        setTribeGroupList(filterActiveItems(resData.data.items || []));
      } else {
        toast.error(resData?.message);
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Unable to load tribe groups",
      );
    }
  };

  useEffect(() => {
    fetchTribeGroups();
  }, []);

  const groupOptions = tribeGroupList.map((group) => ({
    value: group.id,
    label: group.name,
  }));

  const handleDateRangeChange = ({ startDate: newStart, endDate: newEnd }) => {
    setStartDate(newStart);
    setEndDate(newEnd);
    setPage(1);
  };

  const handleStatusChange = (option) => {
    setPage(1);
    setStatusFilter(option?.value || null);
  };

  const handleGroupChange = (option) => {
    setPage(1);
    setGroupFilter(option?.value || null);
  };

  const handleDelete = async () => {
    try {
      setLoading(true);
      const response = await authAxios().delete(`/notification/${deleteId}`);

      if (response.data.success) {
        toast.success("Notification deleted successfully");
        setDeleteModal(false);
        setDeleteId(null);
        // fetchNotifications();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Failed to delete notification.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="space-y-6">
        <div className="relative flex lg:flex-row flex-col justify-between gap-4">
          <div className="flex lg:flex-row flex-col gap-2 flex-1">
            <div className="lg:max-w-[200px] w-full">
              <DateRangePicker
                onChange={handleDateRangeChange}
                panelOffsetTop={100}
                panelOffsetLeft={0}
              />
            </div>

            <div className="w-full lg:max-w-[200px]">
              <Select
                placeholder="Filter by status"
                value={statusType.find((o) => o.value === statusFilter) || null}
                options={statusType}
                onChange={handleStatusChange}
                isClearable
                styles={customStyles}
              />
            </div>

            <div className="w-full lg:max-w-[200px]">
              <Select
                placeholder="Filter by tribe group"
                value={
                  groupOptions.find((o) => o.value === groupFilter) || null
                }
                options={groupOptions}
                onChange={handleGroupChange}
                isClearable
                styles={customStyles}
              />
            </div>
          </div>

          <button className="custom--btn" onClick={() => setAddNew(true)}>
            <FiPlus />
            <span>New Notification</span>
          </button>
        </div>

        <div className="mt-3">
          <div className="box--shadow bg-white rounded-[15px] p-4">
            <div className="relative overflow-x-auto">
              <table className="w-full text-sm text-left text-gray-500">
                <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                  <tr>
                    <th className="px-2 py-4 min-w-[70px]">Image</th>
                    <th className="px-2 py-4 min-w-[200px]">Title</th>
                    <th className="px-2 py-4 min-w-[120px]">Tribe Group</th>
                    <th className="px-2 py-4 min-w-[180px]">Tribes</th>
                    <th className="px-2 py-4 min-w-[120px]">Created By</th>
                    <th className="px-2 py-4 min-w-[150px]">Send Time</th>
                    <th className="px-2 py-4 min-w-[80px] text-right">Sent</th>
                    <th className="px-2 py-4 min-w-[80px] text-right">Delivered</th>
                    <th className="px-2 py-4 min-w-[110px] text-right">
                      Opened
                    </th>
                    <th className="px-2 py-4 min-w-[100px] text-center">
                      Status
                    </th>
                    <th className="px-2 py-4 min-w-[100px] text-center">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {notifications?.length > 0 ? (
                    notifications.map((row, index) => {
                      const isSent = row.status === "SENT";
                      const isScheduled = row.status === "SCHEDULED";

                      return (
                        <tr
                          key={row.id || index}
                          className="border-b hover:bg-gray-50 text-xs"
                        >
                          <td className="px-2 py-4">
                            {row.image ? (
                              <img
                                src={row.image}
                                alt={row.title}
                                className="w-14 h-7 rounded object-cover"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded bg-gray-100 flex items-center justify-center text-gray-400">
                                <IoIosNotifications size={16} />
                              </div>
                            )}
                          </td>

                          <td className="px-2 py-4 font-medium text-gray-900">
                            <div className="whitespace-normal break-words">
                              {row.title}
                            </div>
                          </td>

                          <td className="px-2 py-4">{getGroupText(row)}</td>

                          <td className="px-2 py-4">
                            <div className="whitespace-normal break-words">
                              {getTribeText(row)}
                            </div>
                          </td>

                          <td className="px-2 py-4">
                            {row.staff?.name || "--"}
                          </td>

                          <td className="px-2 py-4 whitespace-nowrap">
                            {formatWithTimeDate(
                              row.sent_at || row.scheduled_at,
                            ) || "--"}
                          </td>

                          <td className="px-2 py-4 text-right">
                            {isSent ? formatNumber(row.sent_count) : "-"}
                          </td>

                          <td
                            className={`px-2 py-4 text-right ${
                              isSent && row.delivered_percent == null
                                ? "text-gray-400"
                                : ""
                            }`}
                          >
                            {!isSent
                              ? "-"
                              : row.delivered_percent == null
                                ? "Updating"
                                : `${row.delivered_percent}%`}
                          </td>

                          <td className="px-2 py-4 text-right">
                            {isSent
                              ? `${formatNumber(row.opened_count)} (${openRate(
                                  row.opened_count,
                                  row.sent_count,
                                )})`
                              : "-"}
                          </td>

                          <td className="px-2 py-4 text-center">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-medium ${statusClass(
                                row.status,
                              )}`}
                            >
                              {formatText(row.status)}
                            </span>
                          </td>

                          <td className="px-2 py-4">
                            <div className="flex items-center justify-center gap-[1px]">
                              {isScheduled ? (
                                <>
                                  <Tooltip
                                    id={`tooltip-edit-${row.id}`}
                                    content="Edit"
                                    place="left"
                                  >
                                    <button
                                      onClick={() => {
                                        setEditId(row.id);
                                        setAddNew(true);
                                      }}
                                      className="text-black bg-gray-100 w-[30px] h-[30px] flex items-center justify-center rounded-l-md"
                                    >
                                      <MdModeEdit size={18} />
                                    </button>
                                  </Tooltip>

                                  <Tooltip
                                    id={`tooltip-delete-${row.id}`}
                                    content="Delete"
                                    place="left"
                                  >
                                    <button
                                      onClick={() => {
                                        setDeleteId(row.id);
                                        setDeleteModal(true);
                                      }}
                                      className="text-red-500 bg-red-100 w-[30px] h-[30px] flex items-center justify-center rounded-r-md"
                                    >
                                      <FiTrash2 size={18} />
                                    </button>
                                  </Tooltip>
                                </>
                              ) : (
                                <Tooltip
                                  id={`tooltip-view-${row.id}`}
                                  content="View"
                                  place="left"
                                >
                                  <button
                                    onClick={() => setViewId(row.id)}
                                    className="text-black bg-gray-100 w-[30px] h-[30px] flex items-center justify-center rounded-md"
                                  >
                                    <FaEye size={16} />
                                  </button>
                                </Tooltip>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={11}
                        className="px-4 py-6 text-center text-gray-500"
                      >
                        No records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {/* Pagination */}
            <Pagination
              page={page}
              totalPages={totalPages}
              rowsPerPage={rowsPerPage}
              totalCount={totalCount}
              currentDataLength={notifications.length}
              onPageChange={(newPage) => {
                setPage(newPage);
                // fetchNotifications(newPage);
              }}
            />
          </div>
        </div>
      </div>

      <AddNewNotification
        open={addNew}
        groups={tribeGroupList}
        editId={editId}
        onClose={() => {
          setAddNew(false);
          setEditId(null);
        }}
        // onSuccess={() => fetchNotifications()}
      />

      <ViewNotification
        open={!!viewId}
        viewId={viewId}
        onClose={() => setViewId(null)}
      />

      <Dialog
        open={deleteModal}
        onClose={() => setDeleteModal(false)}
        className="relative z-50"
      >
        <div className="fixed inset-0 bg-black/40" aria-hidden="true" />

        <div className="fixed inset-0 flex items-center justify-center p-4">
          <DialogPanel className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <DialogTitle className="text-lg font-semibold text-gray-900">
              Delete Notification
            </DialogTitle>

            <p className="mt-3 text-sm text-gray-600">
              Are you sure you want to delete this scheduled notification? It
              will not be sent.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => {
                  setDeleteModal(false);
                  setDeleteId(null);
                }}
                className="rounded-md border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-100"
              >
                Cancel
              </button>

              <button
                onClick={handleDelete}
                className="rounded-md bg-red-600 px-4 py-2 text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </>
  );
};

export default IsLoadingHOC(Notification);
