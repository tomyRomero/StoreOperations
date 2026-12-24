using System.Net;
using StoreOps.Api.Tests.Infrastructure;

namespace StoreOps.Api.Tests.Security;

public class AnswerHeadersTests(ApiFixture api) : IClassFixture<ApiFixture>
{
    [Theory]
    [InlineData("/api/store", HttpStatusCode.OK)]
    [InlineData("/api/images/not-there.png", HttpStatusCode.NotFound)]
    public async Task Every_answer_carries_the_security_headers(string path, HttpStatusCode expected)
    {
        var response = await api.Factory.CreateClient().GetAsync(path, TestContext.Current.CancellationToken);

        Assert.Equal(expected, response.StatusCode);
        Assert.Equal(["nosniff"], response.Headers.GetValues("X-Content-Type-Options"));
        Assert.Equal(["default-src 'none'; frame-ancestors 'none'"], response.Headers.GetValues("Content-Security-Policy"));
    }
}
