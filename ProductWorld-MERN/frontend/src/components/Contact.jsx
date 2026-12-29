
import React from 'react'

const Contact = () => {

  const handleSubmit = (e) => {
    e.preventDefault();

    const formData = {
      name: e.target.name.value,
      email: e.target.email.value,
      message: e.target.message.value
    };

    console.log(formData);
  };

  return (
    <div>
      <div className="section">
        <p style={{ fontWeight: "bold", fontSize: "25px" }}>
          Contact Us
        </p>
      </div>

      <div className="contact-flex">

        <div className="form">
          <p style={{ fontWeight: "bold", fontSize: "30px" }}>
            Get in touch
          </p>

          <div>
            <label style={{ fontWeight: "bold", fontSize: "20px" }}>
              Email
            </label>
            <br />
            <p>productworld@gmail.com</p>
          </div>

          <div>
            <label style={{ fontWeight: "bold", fontSize: "20px" }}>
              Mobile No
            </label>
            <br />
            <p>+91 1234567890</p>
          </div>

          <div>
            <label style={{ fontWeight: "bold", fontSize: "20px" }}>
              Address
            </label>
            <br />
            <p>No:25, street road, aaa.</p>
          </div>
        </div>

        <div className="form">
          <form id="contactForm" onSubmit={handleSubmit}>

            <div>
              <label htmlFor="name">Name</label>
              <br />
              <input
                type="text"
                id="name"
                name="name"
                required
              />
            </div>

            <div>
              <label htmlFor="email">Email</label>
              <br />
              <input
                type="email"
                id="email"
                name="email"
                required
              />
            </div>

            <div>
              <label htmlFor="message">Message</label>
              <br />
              <textarea
                id="message"
                name="message"
                required
              />
            </div>

            <div>
              <button type="submit" className="form-submit">
                Submit
              </button>
            </div>

          </form>
        </div>

      </div>
    </div>
  )
}

export default Contact
