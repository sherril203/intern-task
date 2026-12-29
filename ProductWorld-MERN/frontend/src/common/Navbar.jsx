import React from 'react'
import { Link } from 'react-router'
const Navbar = () => {

  const handleAuth = () => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    if (!token) {
        window.location.href = "./login.html";
    } else if (role === "admin") {
        window.location.href = "./Admin.html";
    } else {
        window.location.href = "./index.html";
    }
  }

  const logoutUser = (e) => {
      if (e) 
        e.preventDefault();
    ["token", "role", "username", "email", "admin", "user"].forEach(key => {
        localStorage.removeItem(key);
    });
    window.location.replace("./login.html");
  }
const logout=(e)=> {
    logoutUser(e);
}
  return (
    <nav className="navbar">

      <div style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: "10px"
      }}>
        <img src="./logo/favicon.ico" alt="ProductWorld" />

        <p style={{
          fontFamily: "cursive",
          fontWeight: "bold"
        }}>
          <Link href="index.html" className="link" style={{ color: "black" }}>
            ProductWorld
          </Link>
        </p>
      </div>

      <ul>

        <li className="list">
          <Link href="index.html" className="link">
            <i className="fa-solid fa-house"></i> Home
          </Link>
        </li>

        <li className="list">
          <Link href="Products.html" className="link">
            <i className="fa-solid fa-basket-shopping"></i> Products
          </Link>
        </li>

        <li className="list">
          <Link href="Contact.html" className="link">
            <i className="fa-solid fa-comments"></i> Contact
          </Link>
        </li>

      </ul>

      <div style={{
        display: "flex",
        alignItems: "center",
        gap: "20px"
      }}>

        {/* Cart */}
        <Link href="javascript:void(0)" className="link" id="cartToggle">
          <i className="fa-solid fa-cart-shopping"></i>
          Cart (<span id="cartCount">0</span>)
        </Link>

        {/* Login Button */}
        <button id="authBtn" onClick={handleAuth}>
          <i className="fa-regular fa-circle-user"></i>
          <span id="authText">Login</span>
        </button>

        {/* Hamburger */}
        <div className="menu-container" id="menuContainer" style={{ display: "none" }}>

          <button type="button" id="menuBtn">
            <i className="fa-solid fa-bars"></i>
          </button>

          <div className="dropdown-menu" id="dropdownMenu">

            <Link href="orders.html">
              <i className="fa-solid fa-box"></i> My Orders
            </Link>

            <Link href="Wishlist.html">
              <i className="fa-regular fa-heart"></i> wishlist
            </Link>

            <Link href="Cart.html">
              <i className="fa-solid fa-cart-shopping"></i> My Cart
            </Link>

            <Link href="User.html">
              <i className="fa-solid fa-user"></i> Profile
            </Link>

            <Link href="index.html" onClick={logoutUser}>
              <i className="fa-solid fa-right-from-bracket"></i> Logout
            </Link>

          </div>
        </div>

      </div>
    </nav>
  )
}

export default Navbar
