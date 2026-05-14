    var swiper = new Swiper(".hero-slider", {
        pagination: {
            el: ".hero-slider .swiper-pagination",
            dynamicBullets: true,
            clickable: true,
        },
        autoplay: {
            delay: 2500,
            disableOnInteraction: false,
        },
        loop: true,
        });