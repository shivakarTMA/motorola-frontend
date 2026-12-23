import { Dialog, Transition } from "@headlessui/react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { useFormik } from "formik";
import * as Yup from "yup";
import { RiImageAddLine } from "react-icons/ri";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { authAxios } from "../../../Config/config";
import { customStyles, formatWithTimeDate } from "../../../Helper/helper";
import MultiCheckSelect from "./MultiCheckSelect";

const TITLE_MAX = 50;
const BODY_MAX = 150;
const IMAGE_MAX_BYTES = 1024 * 1024; // 1 MB
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const formatDate = (date) => {
  if (!date || !(date instanceof Date)) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day} ${hour}:${minute}:00`;
};

// "3,5" -> [3, 5]; arrays pass through
const toIds = (value) => {
  if (Array.isArray(value)) return value.map(Number).filter(Boolean);
  if (typeof value === "string" && value.trim()) {
    return value
      .split(",")
      .map((v) => Number(v.trim()))
      .filter(Boolean);
  }
  return [];
};

// Parents first, each followed by its sub-tribes (indented one level)
const orderTribes = (tribes = []) => {
  const ids = new Set(tribes.map((t) => t.id));
  const roots = tribes.filter((t) => !t.parent_id || !ids.has(t.parent_id));
  const result = [];
  roots.forEach((parent) => {
    result.push({ value: parent.id, label: parent.name, level: 0 });
    tribes
      .filter((t) => t.parent_id === parent.id)
      .forEach((child) =>
        result.push({ value: child.id, label: child.name, level: 1 }),
      );
  });
  return result;
};

const multiSelectStyles = {
  ...customStyles,

  multiValue: (base) => ({
    ...base,
    backgroundColor: "#e5e7eb",
    borderRadius: "4px",
  }),

  multiValueLabel: (base) => ({
    ...base,
    color: "#000000",
  }),

  multiValueRemove: (base) => ({
    ...base,
    color: "#000000",
    ":hover": {
      backgroundColor: "#d1d5db",
      color: "#000000",
    },
  }),

  option: (base, { isSelected, isFocused }) => ({
    ...base,
    backgroundColor: isSelected
      ? "#e5e7eb"
      : isFocused
        ? "#f3f4f6"
        : "#ffffff",
    color: "#000000",
    cursor: "pointer",
    ":active": {
      backgroundColor: "#d1d5db",
    },
  }),
};

const AddNewNotification = ({ open, onClose, onSuccess, editId, groups }) => {
  const isEdit = !!editId;
  const [imagePreview, setImagePreview] = useState(null);
  const [tribesByGroup, setTribesByGroup] = useState({});
  const [confirmData, setConfirmData] = useState(null);
  const [saving, setSaving] = useState(false);

  const groupOptions = useMemo(
    () => groups.map((g) => ({ value: g.id, label: g.name })),
    [groups],
  );

  const formik = useFormik({
    initialValues: {
      title: "",
      body: "",
      image_url: null,
      circle_group_ids: [],
      circle_ids: [],
      scheduled_at: null,
    },
    validationSchema: Yup.object({
      title: Yup.string()
        .trim()
        .required("Title is required")
        .max(TITLE_MAX, `Title must be at most ${TITLE_MAX} characters`),
      body: Yup.string()
        .trim()
        .required("Message is required")
        .max(BODY_MAX, `Message must be at most ${BODY_MAX} characters`),
      image_url: Yup.mixed()
        .nullable()
        .test("fileType", "Only JPG, PNG, or WEBP allowed", (value) => {
          if (!value || typeof value === "string") return true;
          return IMAGE_TYPES.includes(value.type);
        })
        .test("fileSize", "Image must be 1 MB or smaller", (value) => {
          if (!value || typeof value === "string") return true;
          return value.size <= IMAGE_MAX_BYTES;
        }),
      circle_group_ids: Yup.array().min(1, "Tribe group is required"),
      circle_ids: Yup.array().min(1, "Tribe is required"),
      scheduled_at: Yup.date()
        .nullable()
        .required("Schedule date & time is required")
        .min(new Date(), "Schedule time must be in the future"),
    }),
    // Validation passed: ask for confirmation before saving
    onSubmit: (values, { setSubmitting }) => {
      setConfirmData(values);
      setSubmitting(false);
    },
  });

  const { circle_group_ids, circle_ids } = formik.values;

  // Load tribes for newly selected tribe groups
  useEffect(() => {
    const missing = circle_group_ids.filter((id) => !tribesByGroup[id]);
    if (!missing.length) return;

    Promise.all(
      missing.map((id) =>
        authAxios()
          .get("/tribe", { params: { circle_group_id: id, limit: 1000 } })
          .then((res) => [id, res?.data?.data?.items || []])
          .catch(() => [id, []]),
      ),
    ).then((entries) =>
      setTribesByGroup((prev) => ({ ...prev, ...Object.fromEntries(entries) })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [circle_group_ids]);

  // Tribe options grouped under the selected tribe groups
  const tribeOptions = useMemo(
    () =>
      groupOptions
        .filter((g) => circle_group_ids.includes(g.value))
        .map((g) => ({
          label: g.label.toUpperCase(),
          options: orderTribes(tribesByGroup[g.value]),
        }))
        .filter((g) => g.options.length > 0),
    [groupOptions, circle_group_ids, tribesByGroup],
  );

  const visibleTribeIds = useMemo(
    () => tribeOptions.flatMap((g) => g.options.map((o) => o.value)),
    [tribeOptions],
  );

  // Drop selected tribes whose tribe group was unselected
  useEffect(() => {
    const allLoaded = circle_group_ids.every((id) => tribesByGroup[id]);
    if (!allLoaded) return;
    const kept = circle_ids.filter((id) => visibleTribeIds.includes(id));
    if (kept.length !== circle_ids.length) {
      formik.setFieldValue("circle_ids", kept);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleTribeIds]);

  // Build/revoke the image preview URL whenever the file changes
  useEffect(() => {
    const image = formik.values.image_url;
    if (!image) {
      setImagePreview(null);
      return;
    }
    if (typeof image === "string") {
      setImagePreview(image);
      return;
    }
    const url = URL.createObjectURL(image);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [formik.values.image_url]);

  useEffect(() => {
    if (!editId) {
      formik.resetForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  // Edit: load notification by id
  useEffect(() => {
    const fetchNotificationById = async () => {
      if (!editId) return;

      try {
        const res = await authAxios().get(`/marketing-notification/${editId}`);
        const data = res?.data?.data;

        if (res?.data?.success && data) {
          const groupIds = toIds(data.circle_group_ids).length
            ? toIds(data.circle_group_ids)
            : (data.circle_group || []).map((g) => g.id);

          const tribeIds = toIds(data.circle_ids).length
            ? toIds(data.circle_ids)
            : (data.circle || []).map((c) => c.id);

          formik.setValues({
            title: data.title || "",
            body: data.body || "",
            image_url: data.image_url || null,
            circle_group_ids: groupIds,
            circle_ids: tribeIds,
            scheduled_at: data.scheduled_at
              ? new Date(data.scheduled_at.replace(" ", "T"))
              : null,
          });
        }
      } catch (err) {
        console.error("Failed to load notification:", err);
      }
    };

    fetchNotificationById();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  const handleClose = () => {
    formik.resetForm();
    setConfirmData(null);
    onClose();
  };

  const handleConfirm = async () => {
    const values = confirmData;

    try {
      setSaving(true);
      const formData = new FormData();

      formData.append("title", values.title.trim());
      formData.append("body", values.body.trim());
      formData.append("circle_group_ids", values.circle_group_ids.join(","));
      formData.append("circle_ids", values.circle_ids.join(","));
      formData.append("scheduled_at", formatDate(values.scheduled_at));

      if (values.image_url instanceof File) {
        formData.append("image_url", values.image_url);
      }

      const config = { headers: { "Content-Type": "multipart/form-data" } };

      if (isEdit) {
        await authAxios().put(
          `/marketing-notification/${editId}`,
          formData,
          config,
        );
        toast.success("Notification updated successfully");
      } else {
        await authAxios().post("/marketing-notification", formData, config);
        toast.success("Notification scheduled successfully");
      }

      onSuccess?.();
      handleClose();
    } catch (err) {
      console.error(err);
      toast.error(err?.response?.data?.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  // Audience text for the confirm dialog, e.g. "AI Lab and Tech SOS (Tech)"
  const audienceText = () => {
    if (!confirmData) return "";
    const allTribes =
      visibleTribeIds.length > 0 &&
      visibleTribeIds.every((id) => confirmData.circle_ids.includes(id));
    const allGroups =
      groups.length > 0 &&
      confirmData.circle_group_ids.length === groups.length;

    const groupNames = groupOptions
      .filter((g) => confirmData.circle_group_ids.includes(g.value))
      .map((g) => g.label)
      .join(", ");

    if (allTribes && allGroups) return "all tribes";
    if (allTribes) return `all tribes in ${groupNames}`;

    const tribeNames = tribeOptions
      .flatMap((g) => g.options)
      .filter((o) => confirmData.circle_ids.includes(o.value))
      .map((o) => o.label);

    return `${tribeNames.join(", ")} (${groupNames})`;
  };

  return (
    <>
      <Transition appear show={open && !confirmData} as={Fragment}>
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
                  <div className="border-b px-6 py-4">
                    <Dialog.Title className="text-lg font-semibold">
                      {isEdit ? "Edit Notification" : "Add New Notification"}
                    </Dialog.Title>
                  </div>

                  <form onSubmit={formik.handleSubmit} className="p-6 space-y-5">
                    {/* Title */}
                    <div>
                      <label className="block mb-2 text-sm font-medium">
                        Title<span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        name="title"
                        maxLength={TITLE_MAX}
                        value={formik.values.title}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        className="custom--input w-full"
                        placeholder="Title"
                      />
                      <div className="flex justify-between mt-1">
                        <p className="text-red-500 text-sm">
                          {formik.touched.title && formik.errors.title}
                        </p>
                        <span className="text-xs text-gray-500">
                          {formik.values.title.length}/{TITLE_MAX}
                        </span>
                      </div>
                    </div>

                    {/* Message (body) */}
                    <div>
                      <label className="block mb-2 text-sm font-medium">
                        Message<span className="text-red-600">*</span>
                      </label>
                      <textarea
                        name="body"
                        rows={3}
                        maxLength={BODY_MAX}
                        value={formik.values.body}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        className="custom--input w-full resize-none"
                        placeholder="Message"
                      />
                      <div className="flex justify-between mt-1">
                        <p className="text-red-500 text-sm">
                          {formik.touched.body && formik.errors.body}
                        </p>
                        <span className="text-xs text-gray-500">
                          {formik.values.body.length}/{BODY_MAX}
                        </span>
                      </div>
                    </div>

                    {/* Image */}
                    <div>
                      <label className="block mb-2 text-sm font-medium">
                        Image
                      </label>

                      {imagePreview && (
                        <div className="mb-2 relative w-full aspect-[2/1] rounded overflow-hidden border">
                          <img
                            src={imagePreview}
                            alt="Notification preview"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              formik.setFieldValue("image_url", null)
                            }
                            className="absolute top-2 right-2 bg-white text-black text-xs px-2 py-1 rounded shadow"
                          >
                            Remove
                          </button>
                        </div>
                      )}

                      <label
                        htmlFor="notification-image"
                        className="block text-center cursor-pointer border border-gray-400 text-gray-400 rounded py-2 text-sm"
                      >
                        <span className="flex items-center gap-2 justify-center">
                          <RiImageAddLine />{" "}
                          {imagePreview ? "REPLACE IMAGE" : "UPLOAD IMAGE"}
                        </span>
                      </label>
                      <input
                        id="notification-image"
                        name="image_url"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          formik.setFieldTouched("image_url", true, false);
                          formik.setFieldValue(
                            "image_url",
                            e.target.files?.[0] || null,
                          );
                          e.target.value = "";
                        }}
                      />
                      <p className="text-xs text-gray-500 mt-1">max 1 MB</p>

                      {formik.touched.image_url && formik.errors.image_url && (
                        <p className="text-red-500 text-sm mt-1">
                          {formik.errors.image_url}
                        </p>
                      )}
                    </div>

                    {/* Tribe Group */}
                    <div>
                      <label className="block mb-2 text-sm font-medium">
                        Tribe Group<span className="text-red-600">*</span>
                      </label>
                      <MultiCheckSelect
                        options={groupOptions}
                        value={circle_group_ids}
                        styles={multiSelectStyles}
                        onChange={(ids) =>
                          formik.setFieldValue("circle_group_ids", ids)
                        }
                        onBlur={() =>
                          formik.setFieldTouched("circle_group_ids", true)
                        }
                        placeholder="Select Tribe Group"
                      />
                      {formik.touched.circle_group_ids &&
                        formik.errors.circle_group_ids && (
                          <p className="text-red-500 text-sm mt-1">
                            {formik.errors.circle_group_ids}
                          </p>
                        )}
                    </div>

                    {/* Tribe */}
                    <div>
                      <label className="block mb-2 text-sm font-medium">
                        Tribe<span className="text-red-600">*</span>
                      </label>
                      <MultiCheckSelect
                        options={tribeOptions}
                        value={circle_ids}
                        styles={multiSelectStyles}
                        onChange={(ids) =>
                          formik.setFieldValue("circle_ids", ids)
                        }
                        onBlur={() => formik.setFieldTouched("circle_ids", true)}
                        placeholder="Select Tribe"
                        isDisabled={!circle_group_ids.length}
                        noOptionsMessage={() => "No tribes found"}
                      />
                      {formik.touched.circle_ids && formik.errors.circle_ids && (
                        <p className="text-red-500 text-sm mt-1">
                          {formik.errors.circle_ids}
                        </p>
                      )}
                    </div>

                    {/* Schedule Date & Time */}
                    <div>
                      <label className="block mb-2 text-sm font-medium">
                        Schedule Date &amp; Time
                        <span className="text-red-600">*</span>
                      </label>
                      <div className="custom--date w-full">
                        <DatePicker
                          selected={formik.values.scheduled_at}
                          onChange={(date) =>
                            formik.setFieldValue("scheduled_at", date)
                          }
                          onBlur={() =>
                            formik.setFieldTouched("scheduled_at", true)
                          }
                          showTimeSelect
                          timeIntervals={1}
                          dateFormat="dd/MM/yyyy hh:mm aa"
                          placeholderText="Select Date & Time"
                          className="custom--input w-full"
                          minDate={new Date()}
                          minTime={
                            !formik.values.scheduled_at ||
                            new Date().toDateString() ===
                              formik.values.scheduled_at.toDateString()
                              ? new Date()
                              : new Date(0, 0, 0, 0, 0)
                          }
                          maxTime={new Date(0, 0, 0, 23, 59)}
                          onKeyDown={(e) => e.preventDefault()}
                        />
                      </div>
                      {formik.touched.scheduled_at &&
                        formik.errors.scheduled_at && (
                          <p className="text-red-500 text-sm mt-1">
                            {formik.errors.scheduled_at}
                          </p>
                        )}
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t">
                      <button
                        type="button"
                        onClick={handleClose}
                        className="custom--btn !bg-white !border !border-black !text-black"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={formik.isSubmitting}
                        className="custom--btn disabled:opacity-60"
                      >
                        Submit
                      </button>
                    </div>
                  </form>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>

      {/* Confirm schedule */}
      <Dialog
        open={open && !!confirmData}
        onClose={() => !saving && setConfirmData(null)}
        className="relative z-50"
      >
        <div className="fixed inset-0 bg-black/40" aria-hidden="true" />
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <Dialog.Panel className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <Dialog.Title className="text-lg font-semibold text-gray-900">
              {isEdit
                ? "Update this scheduled notification?"
                : "Schedule this notification?"}
            </Dialog.Title>

            <p className="mt-3 text-sm text-gray-600">
              "{confirmData?.title}" will go to members of{" "}
              <b className="text-gray-900">{audienceText()}</b> on{" "}
              <b className="text-gray-900">
                {formatWithTimeDate(confirmData?.scheduled_at)}
              </b>
              .
            </p>
            <p className="mt-3 text-sm text-gray-600">
              Once sent, it can't be recalled from phones. You can still edit
              or delete it until it's sent.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmData(null)}
                disabled={saving}
                className="custom--btn !bg-white !border !border-black !text-black"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={saving}
                className="custom--btn disabled:opacity-60"
              >
                {saving ? "Saving..." : "Confirm"}
              </button>
            </div>
          </Dialog.Panel>
        </div>
      </Dialog>
    </>
  );
};

export default AddNewNotification;