"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRegister } from "@/hooks/use-auth";
import { usePublicSettings } from "@/hooks/use-settings";
import { PageLoader } from "@/components/common/page-loader";

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters"),
    email: z.string().trim().email("Please enter a valid email"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const registerMutation = useRegister();
  const { data: publicSettings } = usePublicSettings();
  const [backgroundImage, setBackgroundImage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  useEffect(() => {
    const bgUrlsStr = publicSettings?.login_background_urls || publicSettings?.login_background_url;
    if (bgUrlsStr) {
      const urls = bgUrlsStr.split(",").filter(Boolean);
      if (urls.length > 0) {
        const randomImage = urls[Math.floor(Math.random() * urls.length)];
        setBackgroundImage(randomImage);
      }
    }
  }, [publicSettings]);

  const onSubmit = (data: RegisterFormData) => {
    const { confirmPassword, fullName, ...rest } = data;
    void confirmPassword;
    registerMutation.mutate({
      ...rest,
      full_name: fullName,
    }, {
      onSuccess: () => {
        setIsRedirecting(true);
      },
    });
  };

  const showLoader = registerMutation.isPending || isRedirecting;
  const loaderText = isRedirecting ? "Preparing your dashboard..." : "Creating account...";

  return (
    <>
      <PageLoader open={showLoader} text={loaderText} />
      <div className="min-h-screen h-screen flex">
        {/* Left Side - Background Image (60%) */}
        <div className="hidden lg:flex lg:w-[60%] relative overflow-hidden">
          {backgroundImage ? (
            <img
              src={backgroundImage}
              alt="Background"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#CD0B65] to-[#3B0A5E]" />
          )}
          {/* Overlay Content */}
          <div className="relative z-10 flex flex-col justify-center p-12 text-white">
            <h2 className="text-4xl font-bold mb-4">Join Us</h2>
            <p className="text-lg text-white/80 max-w-md">
              Create your account to get started with the admin dashboard.
            </p>
          </div>
          {/* Dark Overlay for better text readability */}
          <div className="absolute inset-0 bg-black/20" />
        </div>

        {/* Right Side - Register Form (40%) */}
        <div className="w-full lg:w-[40%] bg-white flex items-center justify-center p-8 overflow-y-auto">
          <div className="w-full max-w-md space-y-6">
            {/* Header */}
            <div className="space-y-2 text-center">
              <h1 className="text-3xl font-bold text-gray-900">Create Account</h1>
              <p className="text-gray-500 text-sm">
                Register for admin access
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Full Name Field */}
              <div className="space-y-2">
                <Label htmlFor="fullName" className="text-gray-700 text-sm font-medium">
                  Full Name
                </Label>
                <Input
                  id="fullName"
                  placeholder="John Doe"
                  className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-indigo-500"
                  {...register("fullName")}
                />
                {errors.fullName && (
                  <p className="text-sm text-red-500">{errors.fullName.message}</p>
                )}
              </div>

              {/* Email Field */}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-gray-700 text-sm font-medium">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@company.com"
                  className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-indigo-500"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-sm text-red-500">{errors.email.message}</p>
                )}
              </div>

              {/* Password Field */}
              <div className="space-y-2">
                <Label htmlFor="password" className="text-gray-700 text-sm font-medium">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-indigo-500 pr-10"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    className="absolute right-0 top-0 h-full px-3 text-gray-400 hover:text-gray-600 transition-colors"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-sm text-red-500">{errors.password.message}</p>
                )}
              </div>

              {/* Confirm Password Field */}
              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-gray-700 text-sm font-medium">
                  Confirm Password
                </Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className="bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-indigo-500 pr-10"
                    {...register("confirmPassword")}
                  />
                  <button
                    type="button"
                    className="absolute right-0 top-0 h-full px-3 text-gray-400 hover:text-gray-600 transition-colors"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="text-sm text-red-500">{errors.confirmPassword.message}</p>
                )}
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                className="w-full bg-indigo-600 text-white hover:bg-indigo-700 font-medium"
                isLoading={registerMutation.isPending}
              >
                Create Account
              </Button>

              {/* Login Link */}
              <p className="text-sm text-center text-gray-500">
                Already have an account?{" "}
                <Link
                  href="/auth/login"
                  className="text-indigo-600 hover:text-indigo-500 font-medium"
                >
                  Sign In
                </Link>
              </p>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
