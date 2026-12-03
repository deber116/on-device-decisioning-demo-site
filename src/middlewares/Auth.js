/*
Copyright 2020 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/

import { getOrCreateGuestKey } from '../utils/guest'

export const Auth = store => next => action => {
    let filterUserData = (data) => {
        const guestKey = getOrCreateGuestKey()
        let newCart = {}
        Object.keys(data || {}).map((key) => {
            if (guestKey && data[key] && data[key].guestKey == guestKey) {
                newCart[key] = data[key]
            }
        })
        return newCart
    }

    switch (action.type) {
    case 'RECEIVE_CART':
        return next({ type: 'RECEIVE_CART', payload: filterUserData(action.payload) })
    case 'RECEIVE_WL':
        return next({ type: 'RECEIVE_WL', payload: filterUserData(action.payload) })
    default:
        return next(action)
    }
}
