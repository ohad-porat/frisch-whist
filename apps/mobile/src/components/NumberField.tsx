import { TextField } from "./TextField";

interface NumberFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  /** Shown under the field, in the error color, and read out with it. */
  readonly error?: string | undefined;
  readonly testID?: string;
}

/**
 * A field for a whole number. It keeps the raw text: whether the number is
 * valid is for the caller (and the engine) to decide.
 */
export function NumberField({ label, value, onChangeText, error, testID }: NumberFieldProps) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChangeText}
      error={error}
      maxLength={4}
      {...(testID === undefined ? {} : { testID })}
      // Typing replaces the number, instead of adding to it.
      input={{ keyboardType: "number-pad", selectTextOnFocus: true }}
    />
  );
}
