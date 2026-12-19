const ASSISTANT_NAME = "JARVIS";
document.querySelectorAll(".name").forEach(function (el) {
  el.textContent = ASSISTANT_NAME;
});

const observer = new IntersectionObserver(function (entries) {
  entries.forEach(function (entry) {
    if (entry.isIntersecting) entry.target.classList.add("show");
  });
});
document.querySelectorAll(".reveal").forEach(function (el) {
  observer.observe(el);
});