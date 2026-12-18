import { FormEvent, useCallback, useState } from "react"

/**
 * True once every required text field of the form (email, password, names…)
 * is filled in validly; it stays true from then on. Forms show their
 * reCAPTCHA only then, so it can't be ticked before the form is filled and
 * go stale while the visitor types (and is never unmounted, which would reset it).
 *
 * Spread `formProps` on the <form>. Focus is checked too, for browsers that
 * autofill without an input event.
 */
export const useFilledForm = () => {
  const [filled, setFilled] = useState(false)

  const check = useCallback((event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget
    const fields = Array.from(
      form.querySelectorAll<HTMLInputElement>("input[required]")
    ).filter((el) => !["checkbox", "radio", "hidden"].includes(el.type))
    if (fields.length && fields.every((el) => el.value.trim() && el.validity.valid)) {
      setFilled(true)
    }
  }, [])

  return { filled, formProps: filled ? {} : { onInput: check, onFocus: check } }
}
