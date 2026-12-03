import { generate } from 'randomstring'

const GUEST_STORAGE_KEY = 'guest'

export const getOrCreateGuestKey = () => {
    if (typeof localStorage === 'undefined') {
        return null
    }

    let guestKey = localStorage.getItem(GUEST_STORAGE_KEY)
    if (!guestKey) {
        guestKey = generate(7)
        localStorage.setItem(GUEST_STORAGE_KEY, guestKey)
    }

    return guestKey
}
