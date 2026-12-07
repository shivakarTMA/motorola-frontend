import React from "react";
import Select, { components } from "react-select";
import { customStyles } from "../../../Helper/helper";

export const ALL_VALUE = "ALL";
const ALL_OPTION = { value: ALL_VALUE, label: "All" };

const flattenOptions = (options = []) =>
  options.flatMap((opt) => (opt.options ? opt.options : [opt]));

const CheckOption = (props) => {
  const { data, isSelected } = props;
  const level = data.level || 0;

  return (
    <components.Option {...props}>
      <div
        className={`flex items-center gap-2 ${
          data.value === ALL_VALUE ? "font-semibold" : ""
        }`}
        style={{ paddingLeft: level * 20 }}
      >
        <input
          type="checkbox"
          checked={isSelected}
          readOnly
          className=" pointer-events-none"
        />
        <span>{data.label}</span>
      </div>
    </components.Option>
  );
};

 const selectStyles = {
    ...customStyles,
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
    // Light chips instead of the global black ones
    multiValue: (base) => ({
      ...base,
      backgroundColor: "#f3f4f6",
      border: "1px solid #e5e7eb",
      borderRadius: "4px",
    }),
    multiValueLabel: (base) => ({
      ...base,
      color: "#111827",
      fontSize: window.innerWidth < 640 ? "12px" : "14px",
    }),
    multiValueRemove: (base) => ({
      ...base,
      color: "#6b7280",
      ":hover": {
        backgroundColor: "#e5e7eb",
        color: "#111827",
      },
    }),
  };

const MultiCheckSelect = ({
  options = [],
  value = [],
  onChange,
  onBlur,
  placeholder,
  isDisabled,
  noOptionsMessage,
}) => {
  const flat = flattenOptions(options);
  const allIds = flat.map((o) => o.value);
  const allSelected =
    allIds.length > 0 && allIds.every((id) => value.includes(id));

  const displayValue = allSelected
    ? [ALL_OPTION]
    : flat.filter((o) => value.includes(o.value));

  const toggle = (id) => {
    if (id === ALL_VALUE) {
      onChange(allSelected ? [] : allIds);
      return;
    }
    onChange(
      value.includes(id) ? value.filter((v) => v !== id) : [...value, id],
    );
  };

  const handleChange = (_, meta) => {
    switch (meta.action) {
      case "select-option":
      case "deselect-option":
        toggle(meta.option.value);
        break;
      case "remove-value":
      case "pop-value":
        if (!meta.removedValue) return;
        if (meta.removedValue.value === ALL_VALUE) onChange([]);
        else onChange(value.filter((v) => v !== meta.removedValue.value));
        break;
      case "clear":
        onChange([]);
        break;
      default:
        break;
    }
  };

  return (
    <Select
      isMulti
      styles={selectStyles}
      options={flat.length ? [ALL_OPTION, ...options] : []}
      value={displayValue}
      onChange={handleChange}
      onBlur={onBlur}
      isOptionSelected={(opt) =>
        opt.value === ALL_VALUE ? allSelected : value.includes(opt.value)
      }
      hideSelectedOptions={false}
      closeMenuOnSelect={false}
      components={{ Option: CheckOption }}
      placeholder={placeholder}
      isDisabled={isDisabled}
      noOptionsMessage={noOptionsMessage}
    />
  );
};

export default MultiCheckSelect;
