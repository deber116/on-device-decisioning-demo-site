/*
Copyright 2020 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/

import store from '../store'
import axios from 'axios'
import {fetchCart} from './fetchCart'

const requestDeleteCart = () => {
  return {
    type: 'REQUEST_DELETE_CART'
  }
}

const receiveDeleteCart = () => {
   return {
    type: 'RECEIVE_DELETE_CART'
  }
}

const getCartKeysForCurrentGuest = (cart) => {
  const guestKey = localStorage.getItem('guest')
  if (!guestKey) return []

  return Object.keys(cart || {}).filter((key) => {
    return cart[key] && cart[key].guestKey === guestKey
  })
}

export  const deleteCart = (cart = {}) => {
 	return dispatch => {
 		dispatch(requestDeleteCart())
    const deleteRequests = getCartKeysForCurrentGuest(cart).map((key) => {
      return axios.delete(`https://e-commerce-react-redux-demo.firebaseio.com/cart/${key}.json`)
    })

 		 return Promise.all(deleteRequests)
 		.then(() => {
 			dispatch(receiveDeleteCart())
 			dispatch(fetchCart())
 		})
 	}
 }
