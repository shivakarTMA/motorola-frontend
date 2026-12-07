import { Dialog, Transition } from "@headlessui/react";
import { Fragment, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { authAxios } from "../../../Config/config";
import { formatText, formatWithTimeDate } from "../../../Helper/helper";
import {
  formatNumber,
  getGroupText,
  getTribeText,
  openRate,
  statusClass,
} from "./notificationHelpers";

const StatCard = ({ label, value, footer }) => (
  <div className="border border-gray-200 rounded-lg p-3">
    <p className="text-xs text-gray-500">{label}</p>
    <p className="text-lg font-bold text-gray-900 mt-1">{value}</p>
    {footer}
  </div>
);

const Field = ({ label, children }) => (
  <div>
    <p className="text-xs font-medium text-gray-500">{label}</p>
    <div className="text-sm text-gray-900 mt-1 break-words">{children}</div>
  </div>
);

const ViewNotification = ({ open, onClose, viewId }) => {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!open || !viewId) return;

    const fetchNotification = async () => {
      try {
        const res = await authAxios().get(`/notification/${viewId}`);
        if (res?.data?.success) {
          setData(res.data.data);
        } else {
          toast.error(res?.data?.message);
        }
      } catch (err) {
        toast.error(err?.response?.data?.message || "Something went wrong");
      }
    };

    fetchNotification();
  }, [open, viewId]);

  const handleClose = () => {
    onClose();
    setData(null);
  };

  const deliveredFinal = data?.delivered_percent != null;
  const breakdown = data?.not_delivered_breakdown || [];

  return (
    <Transition appear show={open} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={handleClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/40" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-5">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-lg rounded-xl bg-white shadow-xl">
                <div className="border-b px-6 py-4 flex items-center justify-between gap-3">
                  <Dialog.Title className="text-lg font-semibold">
                    View Notification
                  </Dialog.Title>
                  {data?.status && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${statusClass(
                        data.status,
                      )}`}
                    >
                      {formatText(data.status)}
                    </span>
                  )}
                </div>

                {!data ? (
                  <p className="p-6 text-sm text-gray-500 text-center">
                    Loading...
                  </p>
                ) : (
                  <div className="p-6 space-y-5">
                    <div className="space-y-4">
                      <Field label="Title">
                        <span className="font-semibold">{data.title}</span>
                      </Field>
                      <Field label="Message">{data.message}</Field>
                      <Field label="Image">
                        {data.image ? (
                          <img
                            src={data.image}
                            alt={data.title}
                            className="w-full aspect-[2/1] rounded object-cover border"
                          />
                        ) : (
                          <span className="text-gray-500">None</span>
                        )}
                      </Field>

                      <div className="grid grid-cols-2 gap-4">
                        <Field label="Tribe Group">{getGroupText(data)}</Field>
                        <Field label="Tribe">{getTribeText(data)}</Field>
                        <Field
                          label={data.status === "SENT" ? "Sent on" : "Send time"}
                        >
                          {formatWithTimeDate(data.sent_at || data.scheduled_at) ||
                            "--"}
                        </Field>
                        <Field label="Created by">
                          {data.staff?.name || "--"}
                        </Field>
                      </div>
                    </div>

                    {data.status === "SENT" && (
                      <div className="border-t pt-4">
                        <p className="text-sm font-semibold mb-3">
                          Performance
                        </p>

                        <div className="grid grid-cols-3 gap-2">
                          <StatCard
                            label="Sent"
                            value={formatNumber(data.sent_count)}
                            footer={
                              <p className="text-xs text-gray-500">
                                {formatNumber(data.failed_count ?? 0)} failed
                              </p>
                            }
                          />
                          <StatCard
                            label="Delivered"
                            value={
                              deliveredFinal
                                ? `${data.delivered_percent}%`
                                : "Updating"
                            }
                            footer={
                              <p className="text-xs text-gray-500">
                                {data.delivery_final ? "Final" : "Updating"}
                              </p>
                            }
                          />
                          <StatCard
                            label="Opened"
                            value={formatNumber(data.opened_count)}
                            footer={
                              <p className="text-xs font-semibold text-green-700">
                                {openRate(data.opened_count, data.sent_count)}{" "}
                                of sent
                              </p>
                            }
                          />
                        </div>

                        {deliveredFinal && breakdown.length > 0 && (
                          <div className="mt-4 text-xs">
                            <p className="font-semibold mb-2">
                              Not delivered (
                              {Math.round((100 - data.delivered_percent) * 10) /
                                10}
                              %)
                            </p>
                            <div className="grid grid-cols-[1fr_auto] gap-y-1 text-gray-700">
                              {breakdown.map((item) => (
                                <Fragment key={item.label}>
                                  <span>{item.label}</span>
                                  <span>{item.percent}%</span>
                                </Fragment>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-3 px-6 py-4 border-t">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="custom--btn !bg-white !border !border-black !text-black"
                  >
                    Close
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};

export default ViewNotification;
