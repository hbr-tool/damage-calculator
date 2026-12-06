import {
    Listbox,
    ListboxButton,
    ListboxOption,
    ListboxOptions,
} from "@headlessui/react";

const ImageSelect = ({ value, onChange, options, className = "" }) => {
    const selected = options.find(item => item.value === value);

    const renderOption = (item) => (
        <div className="flex items-center gap-1 whitespace-nowrap">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-gray-600">
                {item.image && (
                    <img
                        src={item.image}
                        alt=""
                        className="h-6 w-6 object-contain"
                    />
                )}
            </div>
            <span>{item.label}</span>
        </div>
    );

    return (
        <Listbox value={value} onChange={onChange}>
            <div className={`relative ${className}`}>
                <ListboxButton className="flex w-full items-center justify-between border rounded p-0.5">
                    {selected && renderOption(selected)}
                    <span>▼</span>
                </ListboxButton>

                <ListboxOptions className="absolute z-50 mt-1 w-full border rounded bg-white shadow">
                    {options.map(item => (
                        <ListboxOption
                            key={item.value}
                            value={item.value}
                            className="cursor-pointer p-0.5 data-focus:bg-gray-100"
                        >
                            {renderOption(item)}
                        </ListboxOption>
                    ))}
                </ListboxOptions>
            </div>
        </Listbox>
    );
};

export default ImageSelect;