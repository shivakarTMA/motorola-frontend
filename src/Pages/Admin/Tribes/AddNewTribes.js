import { Dialog, Transition } from "@headlessui/react";
import { Fragment, useEffect, useRef, useState } from "react";
import Select from "react-select";
import { useFormik } from "formik";
import * as Yup from "yup";
import { toast } from "react-toastify";
import { customStyles } from "../../../Helper/helper";
import {
  blockOnlyTextKeys,
  sanitizeOnlyText,
  blockOnlyNumericKeys,
  sanitizePositiveInteger,
  sanitizeFreeText,
  handleNumericPaste,
} from "../../../Helper/Inputhelpers";
import { RiImageAddLine } from "react-icons/ri";
import { IoIosSearch } from "react-icons/io";
import { IoClose } from "react-icons/io5";
import { authAxios } from "../../../Config/config";
// import { authAxios } from "../../../config/config";
import { sanitizeInput } from "../../../Helper/helper";

const statusOptions = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
];

const AddNewCircle = ({
  open,
  onClose,
  editId,
  groups = [],
  onSuccess,
  tribeParents = [],
}) => {
  const isEdit = !!editId;

  // console.log("groups in AddNewCircle:", groups);
  // console.log("tribeParents in AddNewCircle:", tribeParents);

  const groupOptions = groups.map((group) => ({
    value: group.id,
    label: group.name,
  }));

  const parentOptions = [
    { value: 0, label: "-- No Parent --" },
    ...tribeParents
      .filter((tribe) => tribe.id !== editId)
      .map((tribe) => ({
        value: tribe.id,
        label: tribe.name,
      })),
  ];

  // Object URLs for live image previews. Kept in separate state (not
  // formik) since these are derived/display-only and must be revoked
  // on change/unmount to avoid leaking memory.
  const [coverPreview, setCoverPreview] = useState(null);
  const [iconPreview, setIconPreview] = useState(null);

  // Tribe owner lookup (same live user search used by the Topbar).
  const [ownerSearch, setOwnerSearch] = useState("");
  const [ownerResults, setOwnerResults] = useState([]);
  const [showOwnerResults, setShowOwnerResults] = useState(false);
  const [loadingOwnerSearch, setLoadingOwnerSearch] = useState(false);
  const ownerRef = useRef(null);

  const formik = useFormik({
    initialValues: {
      name: "",
      circle_group_id: null,
      bio: "",
      cover_image: null,
      icon_image: null,
      position: "",
      status: "",
      is_featured: false,
      parent_id: null,
      owner_id: null,
    },
    validationSchema: Yup.object({
      name: Yup.string().required("Name is required"),
      circle_group_id: Yup.object().nullable().required("Tribes is required"),
      owner_id: Yup.object()
        .nullable()
        .required("Tribe owner is required")
        .test(
          "ownerSelected",
          "Please select a tribe owner from the list",
          (value) => !!value?.value,
        ),
      bio: Yup.string().required("Bio is required"),
      position: Yup.number()
        .typeError("Position must be a number")
        .required("Position is required"),
      cover_image: Yup.mixed()
        .required("Image is required")
        .test("fileType", "Only JPG, PNG, or WEBP allowed", (value) => {
          if (!value || typeof value === "string") return true;
          return ["image/jpeg", "image/png", "image/webp"].includes(value.type);
        }),
      icon_image: Yup.mixed()
        .required("Icon is required")
        .test("fileType", "Only JPG, PNG, or WEBP allowed", (value) => {
          if (!value || typeof value === "string") return true;
          return ["image/jpeg", "image/png", "image/webp"].includes(value.type);
        }),
      // icon_image: Yup.mixed()
      //   .nullable()
      //   .test("fileType", "Only JPG, PNG, or WEBP allowed", (value) => {
      //     if (!value || typeof value === "string") return true;
      //     return ["image/jpeg", "image/png", "image/webp"].includes(value.type);
      //   }),
      status: Yup.string().required("Status is required"),
    }),
    onSubmit: async (values, { resetForm }) => {
      try {
        const formData = new FormData();

        formData.append("name", values.name);
        formData.append("circle_group_id", values.circle_group_id.value);
        formData.append("parent_id", values.parent_id?.value ?? 0);
        formData.append("owner_id", values.owner_id?.value ?? "");
        formData.append("bio", values.bio);
        formData.append("position", values.position);
        formData.append("status", values.status);
        formData.append("is_featured", values.is_featured);

        if (values.cover_image instanceof File) {
          formData.append("cover_image", values.cover_image);
        }

        if (values.icon_image instanceof File) {
          formData.append("icon_image", values.icon_image);
        }

        const config = {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        };

        if (isEdit) {
          await authAxios().put(`/tribe/${editId}`, formData, config);
          toast.success("Tribe updated successfully");
        } else {
          await authAxios().post("/tribe", formData, config);
          toast.success("Tribe created successfully");
        }

        onSuccess?.();
        resetForm();
        onClose();
      } catch (err) {
        console.error(err.response?.data || err.message);
        toast.error(err.response?.data?.errors || "Something went wrong");
      }
    },
  });

  // Live user lookup for the owner field, mirroring the Topbar search.
  const searchOwners = async (value) => {
    if (!value.trim()) {
      setOwnerResults([]);
      setShowOwnerResults(false);
      return;
    }

    try {
      setLoadingOwnerSearch(true);

      const response = await authAxios().get("/dashboard/search", {
        params: {
          search: value,
        },
      });

      if (response.data.success) {
        setOwnerResults(response.data.data || []);
        setShowOwnerResults(true);
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || "Search failed");
    } finally {
      setLoadingOwnerSearch(false);
    }
  };

  useEffect(() => {
    // The input already holds the selected owner's name (just picked or
    // prefilled on edit), so there is nothing to look up.
    if (
      formik.values.owner_id &&
      ownerSearch === formik.values.owner_id.label
    ) {
      return;
    }

    const timer = setTimeout(() => {
      searchOwners(ownerSearch);
    }, 500);

    return () => clearTimeout(timer);
  }, [ownerSearch, formik.values.owner_id]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (ownerRef.current && !ownerRef.current.contains(event.target)) {
        setShowOwnerResults(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleSelectOwner = (owner) => {
    formik.setFieldValue("owner_id", {
      value: owner.id,
      label: owner.name,
      username: owner.username,
    });
    setOwnerSearch(owner.name || "");
    setShowOwnerResults(false);
  };

  const handleClearOwner = () => {
    formik.setFieldValue("owner_id", null);
    formik.setFieldTouched("owner_id", true);
    setOwnerSearch("");
    setOwnerResults([]);
    setShowOwnerResults(false);
  };

  // Build/revoke the cover image preview URL whenever the file changes
  useEffect(() => {
    if (!formik.values.cover_image) {
      setCoverPreview(null);
      return;
    }

    if (typeof formik.values.cover_image === "string") {
      setCoverPreview(formik.values.cover_image);
      return;
    }

    const url = URL.createObjectURL(formik.values.cover_image);
    setCoverPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [formik.values.cover_image]);

  // Build/revoke the icon image preview URL whenever the file changes
  useEffect(() => {
    if (!formik.values.icon_image) {
      setIconPreview(null);
      return;
    }

    if (typeof formik.values.icon_image === "string") {
      setIconPreview(formik.values.icon_image);
      return;
    }

    const url = URL.createObjectURL(formik.values.icon_image);
    setIconPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [formik.values.icon_image]);

  useEffect(() => {
    if (!editId) {
      formik.resetForm();
      setOwnerSearch("");
      setOwnerResults([]);
      setShowOwnerResults(false);
    }
  }, [editId]);

  useEffect(() => {
    const fetchTribesGroupById = async () => {
      if (!editId) return;

      try {
        const res = await authAxios().get(`/tribe/${editId}`);
        const data = res?.data?.data;

        if (res?.data?.success && data) {
          formik.setValues({
            name: data.name || "",
            circle_group_id: data.circle_group_id
              ? {
                  value: data.circle_group_id,
                  label:
                    groups.find((item) => item.id === data.circle_group_id)
                      ?.name || "",
                }
              : null,
            parent_id:
              data.parent_id === 0
                ? {
                    value: 0,
                    label: "-- No Parent --",
                  }
                : {
                    value: data.parent_id,
                    label:
                      tribeParents.find((item) => item.id === data.parent_id)
                        ?.name || "",
                  },
            bio: data.bio || "",
            cover_image: data.cover_image_url || null,
            icon_image: data.icon_url || null,
            position: data.position ?? "",
            status: data.status || "",
            is_featured: data.is_featured ?? false,
            owner_id: data.owner_id
              ? {
                  value: data.owner_id,
                  label: data.owner?.name || "",
                  username: data.owner?.username || "",
                }
              : null,
          });

          // Show the current owner in the lookup input. The tribe payload
          // may only carry owner_id, so fall back to the user endpoint.
          if (data.owner_id) {
            if (data.owner?.name) {
              setOwnerSearch(data.owner.name);
            } else {
              try {
                const ownerRes = await authAxios().get(
                  `/user/${data.owner_id}`,
                );
                const ownerData = ownerRes?.data?.data;

                if (ownerData) {
                  formik.setFieldValue("owner_id", {
                    value: data.owner_id,
                    label: ownerData.name || "",
                    username: ownerData.username || "",
                  });
                  setOwnerSearch(ownerData.name || "");
                }
              } catch (ownerErr) {
                console.error("Failed to load tribe owner:", ownerErr);
              }
            }
          } else {
            setOwnerSearch("");
          }

          // Existing image preview
          setCoverPreview(data.cover_image_url || null);
          setIconPreview(data.icon_url || null);
        }
      } catch (err) {
        console.error("Failed to load tribe:", err);
      }
    };

    fetchTribesGroupById();
  }, [editId, groups]);

  const handleClose = () => {
    formik.resetForm();
    setOwnerSearch("");
    setOwnerResults([]);
    setShowOwnerResults(false);
    onClose();
  };

  return (
    <Transition appear show={open} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={handleClose}>
        {/* Backdrop */}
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
                    {/* Add New Tribes */}
                  {isEdit ? "Edit Tribes" : "Add New Tribes"}

                  </Dialog.Title>
                </div>

                <form onSubmit={formik.handleSubmit} className="p-6 space-y-5">
                  {/* Name */}
                  <div>
                    <label className="block mb-2 text-sm font-medium">
                      Name<span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formik.values.name}
                      // onKeyDown={blockOnlyTextKeys}
                      // onChange={(e) => {
                      //   const cleaned = sanitizeOnlyText(e.target.value);
                      //   formik.setFieldValue("name", cleaned);
                      // }}
                      onChange={(e) =>
                        formik.setFieldValue(e.target.name, sanitizeInput(e.target.value))
                      }
                      onBlur={formik.handleBlur}
                      className="custom--input w-full"
                      placeholder="Name"
                    />

                    {formik.touched.name && formik.errors.name && (
                      <p className="text-red-500 text-sm mt-1">
                        {formik.errors.name}
                      </p>
                    )}
                  </div>

                  {/* Tribe Group */}
                  <div>
                    <label className="block mb-2 text-sm font-medium">
                      Tribe Group<span className="text-red-600">*</span>
                    </label>
                    <Select
                      name="circle_group_id"
                      styles={customStyles}
                      options={groupOptions}
                      value={formik.values.circle_group_id}
                      onChange={(option) =>
                        formik.setFieldValue("circle_group_id", option)
                      }
                      onBlur={() =>
                        formik.setFieldTouched("circle_group_id", true)
                      }
                      placeholder="Tribe Group"
                    />

                    {formik.touched.circle_group_id &&
                      formik.errors.circle_group_id && (
                        <p className="text-red-500 text-sm mt-1">
                          {formik.errors.circle_group_id}
                        </p>
                      )}
                  </div>

                  {/* Parent Tribe */}
                  <div>
                    <label className="block mb-2 text-sm font-medium">
                      Parent Tribe
                    </label>
                    <Select
                      name="parent_id"
                      styles={customStyles}
                      options={parentOptions}
                      value={formik.values.parent_id}
                      onChange={(option) =>
                        formik.setFieldValue("parent_id", option)
                      }
                      onBlur={() => formik.setFieldTouched("parent_id", true)}
                      placeholder="Parent Tribe"
                    />
                  </div>

                  {/* Tribe Owner */}
                  <div>
                    <label className="block mb-2 text-sm font-medium">
                      Tribe Owner<span className="text-red-600">*</span>
                    </label>

                    <div className="relative" ref={ownerRef}>
                      <span className="absolute left-[12px] top-[50%] translate-y-[-50%]">
                        <IoIosSearch className="text-xl text-gray-500" />
                      </span>

                      <input
                        type="text"
                        name="owner_search"
                        autoComplete="off"
                        value={ownerSearch}
                        onChange={(e) => {
                          setOwnerSearch(e.target.value);

                          // Typing invalidates the previous selection.
                          if (formik.values.owner_id) {
                            formik.setFieldValue("owner_id", null);
                          }
                        }}
                        onFocus={() => {
                          if (ownerResults.length) {
                            setShowOwnerResults(true);
                          }
                        }}
                        onBlur={() => formik.setFieldTouched("owner_id", true)}
                        className="custom--input w-full !pl-[40px] !pr-[40px]"
                        placeholder="Search users — name, mobile, or ID"
                      />

                      {(ownerSearch || formik.values.owner_id) && (
                        <button
                          type="button"
                          onClick={handleClearOwner}
                          className="absolute right-[12px] top-[50%] translate-y-[-50%] text-gray-500"
                        >
                          <IoClose className="text-xl" />
                        </button>
                      )}

                      {showOwnerResults && (
                        <div className="absolute top-[100%] mt-1 left-0 w-full bg-white rounded-lg shadow-lg border z-50 max-h-[220px] overflow-y-auto">
                          {loadingOwnerSearch && (
                            <p className="p-3 text-sm text-gray-500">
                              Searching...
                            </p>
                          )}

                          {!loadingOwnerSearch && ownerResults.length === 0 && (
                            <p className="p-3 text-sm text-gray-500">
                              No users found
                            </p>
                          )}

                          {ownerResults.map((owner) => (
                            <div
                              key={owner.id}
                              className="p-3 hover:bg-gray-100 cursor-pointer border-b last:border-b-0"
                              onClick={() => handleSelectOwner(owner)}
                            >
                              <p className="font-semibold text-sm">
                                {owner.name}
                              </p>

                              <p className="text-xs text-gray-500">
                                @{owner.username}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {formik.values.owner_id && (
                      <p className="text-xs text-gray-600 mt-1">
                        Selected owner: {formik.values.owner_id.label}
                        {formik.values.owner_id.username
                          ? ` (@${formik.values.owner_id.username})`
                          : ""}
                      </p>
                    )}

                    {formik.touched.owner_id && formik.errors.owner_id && (
                      <p className="text-red-500 text-sm mt-1">
                        {formik.errors.owner_id}
                      </p>
                    )}
                  </div>

                  {/* Bio */}
                  <div>
                    <label className="block mb-2 text-sm font-medium">
                      Bio<span className="text-red-600">*</span>
                    </label>
                    <textarea
                      name="bio"
                      rows={4}
                      value={formik.values.bio}
                      onChange={(e) => {
                        const cleaned = sanitizeFreeText(sanitizeInput(e.target.value));
                        formik.setFieldValue("bio", cleaned);
                      }}
                      onBlur={formik.handleBlur}
                      className="custom--input w-full resize-none"
                      placeholder="Bio"
                    />

                    {formik.touched.bio && formik.errors.bio && (
                      <p className="text-red-500 text-sm mt-1">
                        {formik.errors.bio}
                      </p>
                    )}
                  </div>

                  {/* Cover Image */}
                  <div>
                    <label className="block mb-2 text-sm font-medium">
                      Cover Image<span className="text-red-600">*</span>
                    </label>

                    {coverPreview && (
                      <div className="mb-2 relative w-full h-32 rounded overflow-hidden border">
                        <img
                          src={coverPreview}
                          alt="Cover preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <label
                      htmlFor="cover_image"
                      className="block text-center cursor-pointer border border-gray-400 text-gray-400 rounded py-2 text-sm"
                    >
                      <span className="flex items-center gap-2 justify-center">
                        <RiImageAddLine />{" "}
                        {coverPreview
                          ? "REPLACE COVER IMAGE"
                          : "UPLOAD COVER IMAGE"}
                      </span>
                    </label>
                    <input
                      id="cover_image"
                      name="cover_image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden "
                      onChange={(e) =>
                        formik.setFieldValue(
                          "cover_image",
                          e.target.files?.[0] || null,
                        )
                      }
                      onBlur={() => formik.setFieldTouched("cover_image", true)}
                    />

                    {formik.values.cover_image && (
                      <p className="text-xs text-black mt-1 truncate">
                        {formik.values.cover_image.name}
                      </p>
                    )}

                    {formik.touched.cover_image &&
                      formik.errors.cover_image && (
                        <p className="text-red-500 text-sm mt-1">
                          {formik.errors.cover_image}
                        </p>
                      )}
                  </div>

                  {/* Icon Image */}
                  <div>
                    <label className="block mb-2 text-sm font-medium">
                      Icon Image<span className="text-red-600">*</span>
                    </label>

                    {iconPreview && (
                      <div className="mb-2 relative w-16 h-16 rounded-full overflow-hidden border">
                        <img
                          src={iconPreview}
                          alt="Icon preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <label
                      htmlFor="icon_image"
                      className="block text-center cursor-pointer border border-gray-400 text-gray-400 rounded py-2 text-sm"
                    >
                      <span className="flex items-center gap-2 justify-center">
                        <RiImageAddLine />{" "}
                        {iconPreview
                          ? "REPLACE ICON IMAGE"
                          : "UPLOAD ICON IMAGE"}
                      </span>
                    </label>
                    <input
                      id="icon_image"
                      name="icon_image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        formik.setFieldValue(
                          "icon_image",
                          e.target.files?.[0] || null,
                        )
                      }
                      onBlur={() => formik.setFieldTouched("icon_image", true)}
                    />

                    {formik.values.icon_image && (
                      <p className="text-xs text-black mt-1 truncate">
                        {formik.values.icon_image.name}
                      </p>
                    )}

                    {formik.touched.icon_image && formik.errors.icon_image && (
                      <p className="text-red-500 text-sm mt-1">
                        {formik.errors.icon_image}
                      </p>
                    )}
                  </div>

                  {/* Position */}
                  <div>
                    <label className="block mb-2 text-sm font-medium">
                      Position<span className="text-red-600">*</span>
                    </label>
                    <input
                      type="number"
                      name="position"
                      onPaste={(e) => handleNumericPaste(e, (val) => formik.setFieldValue("position", val))}
                      value={formik.values.position}
                      onKeyDown={blockOnlyNumericKeys}
                      onChange={(e) => {
                        const cleaned = sanitizePositiveInteger(e.target.value);
                        formik.setFieldValue("position", cleaned);
                      }}
                      onBlur={formik.handleBlur}
                      className="custom--input w-full"
                      placeholder="0"
                    />

                    {formik.touched.position && formik.errors.position && (
                      <p className="text-red-500 text-sm mt-1">
                        {formik.errors.position}
                      </p>
                    )}
                  </div>

                  {/* Status */}
                  <div>
                    <label className="block mb-2 text-sm font-medium">
                      Status<span className="text-red-600">*</span>
                    </label>

                    <Select
                      name="status"
                      styles={customStyles}
                      options={statusOptions}
                      value={statusOptions.find(
                        (item) => item.value === formik.values.status,
                      )}
                      onChange={(option) =>
                        formik.setFieldValue("status", option.value)
                      }
                      onBlur={() => formik.setFieldTouched("status", true)}
                    />

                    {formik.touched.status && formik.errors.status && (
                      <p className="text-red-500 text-sm mt-1">
                        {formik.errors.status}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      id="is_featured"
                      name="is_featured"
                      type="checkbox"
                      checked={formik.values.is_featured}
                      onChange={(e) =>
                        formik.setFieldValue("is_featured", e.target.checked)
                      }
                      className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />

                    <label
                      htmlFor="is_featured"
                      className="text-sm font-medium text-gray-700"
                    >
                      Feature Tribe
                    </label>
                  </div>

                  {formik.touched.is_featured && formik.errors.is_featured && (
                    <p className="text-red-500 text-sm mt-1">
                      {formik.errors.is_featured}
                    </p>
                  )}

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
  );
};

export default AddNewCircle;
