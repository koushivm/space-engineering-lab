// Independent two-body reference integrator. Input and output use km, s.
#include <algorithm>
#include <array>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <stdexcept>

using State = std::array<double, 6>;

double radius(const State& x) {
    return std::hypot(x[0], x[1], x[2]);
}
State rhs(const State& x, double mu) {
    const double r = radius(x);
    const double k = -mu / (r*r*r);
    return {x[3], x[4], x[5], k*x[0], k*x[1], k*x[2]};
}
State add(State x, const State& dx, double h) {
    for (int i=0; i<6; ++i) x[i] += h*dx[i];
    return x;
}
State step(State x, double mu, double h) {
    const auto k1 = rhs(x, mu);
    const auto k2 = rhs(add(x,k1,h/2), mu);
    const auto k3 = rhs(add(x,k2,h/2), mu);
    const auto k4 = rhs(add(x,k3,h), mu);
    for (int i=0; i<6; ++i) x[i] += h*(k1[i]+2*k2[i]+2*k3[i]+k4[i])/6;
    return x;
}
int main() {
    double mu, dt;
    State x{};
    if (!(std::cin >> mu >> dt) || !(mu>0 && dt>0 && std::isfinite(mu+dt))) return 2;
    for (auto& v : x) if (!(std::cin >> v) || !std::isfinite(v)) return 2;
    std::cout << std::setprecision(17);
    int count=0;
    // Reduce the step near periapsis. Land exactly on every requested output epoch.
    for (int n=1; n<=240; ++n) {
        double remaining = dt/240;
        while (remaining>0) {
            double r = radius(x);
            if (!(r>0 && std::isfinite(r)) || ++count>2000000) return 3;
            double h = std::min(remaining, 0.0005 * std::sqrt(r*r*r/mu));
            if (!(h>0)) return 3;
            x = step(x,mu,h);
            remaining -= h;
        }
        for (double v : x) std::cout << v << ' ';
        std::cout << '\n';
    }
}
