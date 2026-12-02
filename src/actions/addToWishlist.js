/*
Copyright 2020 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/

import store from '../store'
import axios from 'axios'
import { generate } from 'randomstring'
import { fetchWishlist } from './fetchWishlist'

/**
 * Create fetchAbout Action
 */
const requestAddToWishlist = () => {
    return {
        type: 'REQUEST_ADD_TO_WL',
    }
}

const receiveAddToWishlist = (data) => {
    return {
        type: 'RECEIVE_ADD_TO_WL',
        payload: data,
    }
}
const checkUserOrGuest = (productId) => {
    let guestKey = localStorage.getItem('guest')
    if (!guestKey) {
        guestKey = generate(7)
        localStorage.setItem('guest', guestKey)
    }

    return { id: productId, guestKey }
}

export const addToWishlist = (productId, target) => {
    return dispatch => {
        dispatch(requestAddToWishlist())
        return axios.post('https://e-commerce-react-redux-demo.firebaseio.com/wishlist.json', checkUserOrGuest(productId))
            .then(response => response)
            .then(json => {
                dispatch(receiveAddToWishlist(json.data))
                dispatch(fetchWishlist())
            })
    }
}
